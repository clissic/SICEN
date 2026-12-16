import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";
import { AVATARS_DIR } from "../utils/avatarFiles.js";
import { CAR_FINE_PROVES_DIR } from "../utils/carFineProveFiles.js";
import { SHIP_FINE_PROVES_DIR } from "../utils/shipFineProveFiles.js";
import { PERSONAL_FINE_PROVES_DIR } from "../utils/personalFineProveFiles.js";
import { INSPECTION_PDFS_DIR } from "../utils/inspectionPDFFiles.js";
import { UNIT_PROCEDIMIENTOS_DIR } from "../utils/unitProcedimientoFiles.js";
import { recordCustodyFromReq } from "../utils/custodyAudit.js";
import { logger } from "../utils/logger.js";
import {
  findStoredFileByPurposeLeaf,
  legacyObjectKey,
} from "../services/storedFiles.service.js";
import {
  findUnitProcedimientoByLeaf,
  userMayAccessUnitProcedimiento,
} from "../services/unitFiles.service.js";
import {
  getSignedDownloadUrlForKey,
  getStorageDriver,
  isS3Driver,
} from "../services/storage/storage.service.js";

const EVIDENCE_FILE_TYPES = new Set([
  "carFineProves",
  "shipFineProves",
  "personalFineProves",
  "inspectionsERP",
]);

const SIGNED_DOWNLOAD_TYPES = new Set([
  ...EVIDENCE_FILE_TYPES,
  "unitProcedimientos",
]);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FILE_TYPES = {
  avatars: {
    baseDir: AVATARS_DIR,
    allowedRoles: null,
    contentTypes: {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    },
  },
  carFineProves: {
    baseDir: CAR_FINE_PROVES_DIR,
    allowedRoles: ["admin", "superAdmin", "contable"],
    contentTypes: {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    },
  },
  shipFineProves: {
    baseDir: SHIP_FINE_PROVES_DIR,
    allowedRoles: ["admin", "superAdmin"],
    contentTypes: {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    },
  },
  personalFineProves: {
    baseDir: PERSONAL_FINE_PROVES_DIR,
    allowedRoles: ["admin", "superAdmin"],
    contentTypes: {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
    },
  },
  inspectionsERP: {
    baseDir: INSPECTION_PDFS_DIR,
    allowedRoles: null,
    contentTypes: {
      ".pdf": "application/pdf",
    },
  },
  unitProcedimientos: {
    baseDir: UNIT_PROCEDIMIENTOS_DIR,
    allowedRoles: null,
    requiresUnitMatch: true,
    contentTypes: {
      ".pdf": "application/pdf",
      ".doc": "application/msword",
      ".docx":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    },
  },
};

function isValidFilename(filename) {
  if (!filename || typeof filename !== "string") return false;
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return false;
  }
  return /^[a-zA-Z0-9._-]+$/.test(filename);
}

export async function getFile(req, res) {
  try {
    const { type, filename } = req.params;
    const user = req.user;

    const fileConfig = FILE_TYPES[type];
    if (!fileConfig) {
      return res.status(404).json({
        ok: false,
        msg: "Tipo de archivo no válido.",
      });
    }

    if (!isValidFilename(filename)) {
      logger.warning(`Path traversal attempt blocked: ${type}/${filename} by user ${user._id}`);
      return res.status(400).json({
        ok: false,
        msg: "Nombre de archivo no válido.",
      });
    }

    if (fileConfig.allowedRoles) {
      if (!fileConfig.allowedRoles.includes(user.role)) {
        logger.info(
          `File access denied: ${type}/${filename} by user ${user._id} (role: ${user.role})`
        );
        return res.status(403).json({
          ok: false,
          msg: "No tiene permisos para acceder a este tipo de archivo.",
        });
      }
    }

    let unitProcedimientoMeta = null;
    if (fileConfig.requiresUnitMatch) {
      unitProcedimientoMeta = await findUnitProcedimientoByLeaf(filename);
      if (!unitProcedimientoMeta) {
        return res.status(404).json({
          ok: false,
          msg: "Archivo no encontrado.",
        });
      }
      if (!userMayAccessUnitProcedimiento(user, unitProcedimientoMeta)) {
        logger.info(
          `File unit denied: ${type}/${filename} by user ${user._id} (unit: ${user.unit})`
        );
        return res.status(403).json({
          ok: false,
          msg: "No tiene permisos para acceder a este archivo.",
        });
      }
    }

    const wantsDownload =
      String(req.query?.download || "").trim() === "1" ||
      String(req.query?.disposition || "")
        .trim()
        .toLowerCase() === "attachment";

    const ext = path.extname(filename).toLowerCase();
    const contentType = fileConfig.contentTypes[ext] || "application/octet-stream";

    if (isS3Driver() && SIGNED_DOWNLOAD_TYPES.has(type)) {
      const stored =
        unitProcedimientoMeta ||
        (await findStoredFileByPurposeLeaf(type, filename));
      const objectKey =
        stored?.objectKey || legacyObjectKey(type, filename);
      const driver = getStorageDriver();
      const exists = await driver.exists(objectKey);
      if (!exists) {
        return res.status(404).json({
          ok: false,
          msg: "Archivo no encontrado.",
        });
      }
      const signedUrl = await getSignedDownloadUrlForKey(objectKey);
      if (!signedUrl) {
        return res.status(500).json({
          ok: false,
          msg: "No se pudo firmar la descarga.",
        });
      }
      if (EVIDENCE_FILE_TYPES.has(type)) {
        recordCustodyFromReq(req, {
          action: wantsDownload ? "download" : "view",
          entityType: "evidenceFile",
          entityId: `${type}/${filename}`,
          evidenceUrl: stored?.webPath || `/uploads/${type}/${filename}`,
          afterHash: stored?.sha256 || "",
        });
      }
      return res.redirect(302, signedUrl);
    }

    const baseDir = path.resolve(fileConfig.baseDir);
    const filePath = path.resolve(baseDir, filename);

    if (!filePath.startsWith(baseDir + path.sep)) {
      logger.warning(`Directory escape attempt blocked: ${filePath} by user ${user._id}`);
      return res.status(400).json({
        ok: false,
        msg: "Ruta de archivo no válida.",
      });
    }

    try {
      await fs.access(filePath);
    } catch {
      const stored = await findStoredFileByPurposeLeaf(type, filename);
      if (stored?.objectKey) {
        const driver = getStorageDriver();
        const abs = await driver.getAbsolutePath?.(stored.objectKey);
        if (abs) {
          try {
            await fs.access(abs);
            res.type(contentType);
            if (wantsDownload) {
              res.setHeader(
                "Content-Disposition",
                `attachment; filename="${filename}"`
              );
            }
            if (EVIDENCE_FILE_TYPES.has(type)) {
              recordCustodyFromReq(req, {
                action: wantsDownload ? "download" : "view",
                entityType: "evidenceFile",
                entityId: `${type}/${filename}`,
                evidenceUrl: stored.webPath,
                afterHash: stored.sha256 || "",
              });
            }
            return res.sendFile(abs, (err) => {
              if (err) {
                logger.error(`Error serving file ${type}/${filename}: ${err.message}`);
                if (!res.headersSent) {
                  res.status(500).json({
                    ok: false,
                    msg: "Error al servir el archivo.",
                  });
                }
              }
            });
          } catch {
            /* fall through */
          }
        }
      }
      return res.status(404).json({
        ok: false,
        msg: "Archivo no encontrado.",
      });
    }

    res.type(contentType);
    if (wantsDownload) {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
    }
    if (EVIDENCE_FILE_TYPES.has(type)) {
      recordCustodyFromReq(req, {
        action: wantsDownload ? "download" : "view",
        entityType: "evidenceFile",
        entityId: `${type}/${filename}`,
        evidenceUrl: `/uploads/${type}/${filename}`,
      });
    }
    res.sendFile(filePath, (err) => {
      if (err) {
        logger.error(`Error serving file ${type}/${filename}: ${err.message}`);
        if (!res.headersSent) {
          res.status(500).json({
            ok: false,
            msg: "Error al servir el archivo.",
          });
        }
      }
    });
  } catch (error) {
    logger.error(`getFile error: ${error.message}`);
    return res.status(500).json({
      ok: false,
      msg: "Error interno del servidor.",
    });
  }
}
