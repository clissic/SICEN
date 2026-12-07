import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import multer from "multer";
import {
  downloadPackageParamsSchema,
  generatePackageParamsSchema,
} from "../config/evidencePackageSigning.config.js";
import {
  createEvidencePackage,
  getEvidencePackageSignedUrl,
  openEvidencePackageStream,
} from "../services/evidencePackage.service.js";
import {
  custodyRequestMeta,
} from "../utils/custodyAudit.js";
import {
  getPublicSigningInfo,
  getEvidencePackageSigning,
} from "../utils/evidencePackageSigning.js";
import { verifyEvidencePackageZip } from "../utils/evidencePackageVerify.js";
import { recordCustodyFromReq } from "../utils/custodyAudit.js";
import { logger } from "../utils/logger.js";

export const evidencePackageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(os.tmpdir(), "sicen-evidence-verify-upload");
      fsp
        .mkdir(dir, { recursive: true })
        .then(() => cb(null, dir))
        .catch((error) => cb(error));
    },
    filename: (_req, file, cb) => {
      cb(null, `${Date.now()}-${path.basename(file.originalname || "pkg.zip")}`);
    },
  }),
  limits: { fileSize: 80 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    const name = String(file.originalname || "").toLowerCase();
    if (!name.endsWith(".zip")) {
      return cb(new Error("Solo se aceptan archivos ZIP."));
    }
    return cb(null, true);
  },
});

function zodErrorMessage(error) {
  return error.issues.map((issue) => issue.message).join(" ");
}

export const evidencePackagesController = {
  async getPublicKey(_req, res) {
    try {
      const info = getPublicSigningInfo();
      return res.status(200).json({
        ok: true,
        ...info,
      });
    } catch (error) {
      logger.error(
        "evidencePackages.getPublicKey: " + (error?.message || error)
      );
      return res.status(500).json({
        ok: false,
        msg: "No se pudo obtener la clave pública.",
      });
    }
  },

  async generate(req, res) {
    try {
      const parsed = generatePackageParamsSchema.safeParse(req.params);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          msg: zodErrorMessage(parsed.error),
        });
      }
      const result = await createEvidencePackage({
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId,
        user: req.user,
        reqMeta: custodyRequestMeta(req),
      });
      return res.status(201).json({
        ok: true,
        msg: "Paquete de evidencia generado.",
        packageId: result.packageId,
        entityType: result.entityType,
        entityId: result.entityId,
        generatedAtUtc: result.generatedAtUtc,
        expiresAtUtc: result.expiresAtUtc,
        zipSha256: result.zipSha256,
        sizeBytes: result.sizeBytes,
        downloadPath: result.downloadPath,
        signedDownloadUrl: result.signedDownloadUrl,
        manifest: result.manifest,
      });
    } catch (error) {
      const status = Number(error?.status) || 500;
      if (status >= 500) {
        logger.error(
          "evidencePackages.generate: " + (error?.message || error)
        );
      }
      return res.status(status).json({
        ok: false,
        msg:
          error?.message ||
          "No se pudo generar el paquete de evidencia.",
        code: error?.code,
      });
    }
  },

  async download(req, res) {
    try {
      const parsed = downloadPackageParamsSchema.safeParse(req.params);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          msg: zodErrorMessage(parsed.error),
        });
      }
      const signing = getEvidencePackageSigning();
      const signedUrl = await getEvidencePackageSignedUrl(
        parsed.data.packageId
      );
      if (signedUrl) {
        await recordCustodyFromReq(req, {
          action: "download",
          entityType: "evidencePackage",
          entityId: parsed.data.packageId,
        });
        return res.redirect(302, signedUrl);
      }

      const { stream, filename, doc } = await openEvidencePackageStream(
        parsed.data.packageId
      );
      await recordCustodyFromReq(req, {
        action: "download",
        entityType: "evidencePackage",
        entityId: parsed.data.packageId,
        afterHash: doc.zipSha256 || "",
      });
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      res.setHeader(
        "Cache-Control",
        "no-store, max-age=0"
      );
      res.setHeader(
        "X-SICEN-Package-Expires-At",
        new Date(doc.downloadExpiresAt).toISOString()
      );
      res.setHeader(
        "X-SICEN-Package-TTL-Seconds",
        String(signing.downloadTtlSeconds)
      );
      stream.on("error", (error) => {
        logger.error(
          "evidencePackages.download stream: " + (error?.message || error)
        );
        if (!res.headersSent) {
          res.status(500).json({
            ok: false,
            msg: "No se pudo descargar el paquete.",
          });
        } else {
          res.destroy(error);
        }
      });
      return stream.pipe(res);
    } catch (error) {
      const status = Number(error?.status) || 500;
      if (status >= 500) {
        logger.error(
          "evidencePackages.download: " + (error?.message || error)
        );
      }
      return res.status(status).json({
        ok: false,
        msg: error?.message || "No se pudo descargar el paquete.",
        code: error?.code,
      });
    }
  },

  async verify(req, res) {
    const uploaded = req.file;
    try {
      if (!uploaded?.path) {
        return res.status(400).json({
          ok: false,
          msg: "Adjunte el ZIP del paquete de evidencia.",
        });
      }
      const result = await verifyEvidencePackageZip(uploaded.path, {
        publicKeyPem: getEvidencePackageSigning().publicKeyPem,
      });
      return res.status(200).json({
        ok: true,
        intact: result.ok,
        filesChecked: result.filesChecked,
        issues: result.issues,
        manifest: result.manifest
          ? {
              caseType: result.manifest.caseType,
              caseId: result.manifest.caseId,
              generatedAtUtc: result.manifest.generatedAtUtc,
              sicenCommit: result.manifest.sicenCommit,
            }
          : null,
      });
    } catch (error) {
      logger.error("evidencePackages.verify: " + (error?.message || error));
      return res.status(Number(error?.status) || 500).json({
        ok: false,
        msg: error?.message || "No se pudo verificar el paquete.",
      });
    } finally {
      if (uploaded?.path) {
        await fsp.unlink(uploaded.path).catch(() => {});
      }
    }
  },
};
