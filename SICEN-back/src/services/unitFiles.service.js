import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { StoredFilesMongoose } from "../DAO/models/mongoose/storedFiles.mongoose.js";
import { fingerprintFile } from "../utils/evidenceHash.js";
import { logger } from "../utils/logger.js";
import {
  UNIT_PROCEDIMIENTOS_DIR,
  UNIT_PROCEDIMIENTOS_PURPOSE,
  UPLOADED_UNIT_PROCEDIMIENTOS_PREFIX,
  ensureUnitProcedimientosDirSync,
} from "../utils/unitProcedimientoFiles.js";
import {
  getStorageDriver,
  isS3Driver,
  putEvidenceObject,
} from "./storage/storage.service.js";
import { webPathForPurposeLeaf } from "./storage/objectKey.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const PROCEDIMIENTOS_SUBDIR = "Procedimientos";

export const UNIT_FILES_PROC_DIVISIONS = Object.freeze(
  new Set(["DIV-I", "DIV-II"])
);

const FRONT_UNITS_ROOT = path.resolve(
  path.join(__dirname, "../../../SICEN-front/public/files/units")
);
const DIST_UNITS_ROOT = path.join(__dirname, "../public/files/units");

export function getUnitFilesLegacyRoots() {
  return [FRONT_UNITS_ROOT, DIST_UNITS_ROOT];
}

function normalizeUnitFolder(unit) {
  const u = typeof unit === "string" ? unit.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{4,6}$/.test(u)) {
    return null;
  }
  return u;
}

function fileKind(fileName) {
  const n = String(fileName || "").toLowerCase();
  if (n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".docx")) return "docx";
  if (n.endsWith(".doc")) return "doc";
  return null;
}

function mimeForKind(kind) {
  if (kind === "pdf") return "application/pdf";
  if (kind === "docx") {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (kind === "doc") return "application/msword";
  return "application/octet-stream";
}

export function procedimientoWebUrl(leaf) {
  return webPathForPurposeLeaf(UNIT_PROCEDIMIENTOS_PURPOSE, leaf);
}

export async function renameUnitsFilesFolder(oldUnitUpper, newUnitUpper) {
  if (oldUnitUpper === newUnitUpper) return;
  await StoredFilesMongoose.updateMany(
    {
      purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
      unitCode: oldUnitUpper,
      voidedAt: null,
    },
    { $set: { unitCode: newUnitUpper } }
  );
}

const INVALID_NAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

export function sanitizeUploadFilename(originalname) {
  let base = path.basename(originalname || "documento");
  base = base.replace(INVALID_NAME_CHARS, "_").replace(/\s+/g, " ").trim();
  if (!base || base === "." || base === "..") {
    base = "documento.pdf";
  }
  let ext = path.extname(base).toLowerCase();
  const allowed = [".pdf", ".doc", ".docx"];
  if (!allowed.includes(ext)) {
    ext = ".pdf";
  }
  let stem = path.basename(base, path.extname(base)) || "documento";
  stem = stem.slice(0, 180);
  return `${stem}${ext}`;
}

export function normalizeProcedimientoRelativePath(raw) {
  if (raw == null || typeof raw !== "string") {
    return null;
  }
  const decoded = decodeURIComponent(raw).trim();
  if (!decoded) {
    return null;
  }
  const parts = decoded
    .replace(/\\/g, "/")
    .split("/")
    .filter((p) => p.length > 0);
  for (const p of parts) {
    if (p === "." || p === "..") {
      return null;
    }
    if (p.length > 200) {
      return null;
    }
  }
  if (parts.length === 0 || parts.length > 32) {
    return null;
  }
  return parts.join("/");
}

export async function listProcedimientosFiles(unit, divisionDir) {
  const u = normalizeUnitFolder(unit);
  if (!u) {
    return { error: "invalid_unit", files: [] };
  }
  if (!UNIT_FILES_PROC_DIVISIONS.has(divisionDir)) {
    return { error: "invalid_division", files: [] };
  }

  const docs = await StoredFilesMongoose.find({
    purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
    unitCode: u,
    division: divisionDir,
    voidedAt: null,
  })
    .sort({ relativePath: 1, originalName: 1, createdAt: 1 })
    .lean();

  const files = docs
    .map((doc) => {
      const displayName = doc.originalName || doc.leaf;
      const kind = fileKind(displayName) || fileKind(doc.leaf);
      if (!kind) return null;
      const relativePath = doc.relativePath || doc.leaf;
      const modifiedAt =
        doc.updatedAt?.toISOString?.() ||
        doc.createdAt?.toISOString?.() ||
        null;
      return {
        name: displayName,
        relativePath,
        kind,
        sizeBytes: Number.isFinite(doc.sizeBytes) ? doc.sizeBytes : 0,
        modifiedAt,
        url: doc.webPath || procedimientoWebUrl(doc.leaf),
        leaf: doc.leaf,
      };
    })
    .filter(Boolean)
    .sort((a, b) =>
      a.relativePath.localeCompare(b.relativePath, "es", { sensitivity: "base" })
    );

  return { error: null, files };
}

export async function listProcedimientosDivIFiles(unit) {
  return listProcedimientosFiles(unit, "DIV-I");
}

export async function listProcedimientosDivIIFiles(unit) {
  return listProcedimientosFiles(unit, "DIV-II");
}

export async function commitUnitProcedimientoUpload({
  file,
  unit,
  divisionDir,
  user,
  relativePath,
}) {
  const u = normalizeUnitFolder(unit);
  if (!u) {
    throw new Error("INVALID_UNIT");
  }
  if (!UNIT_FILES_PROC_DIVISIONS.has(divisionDir)) {
    throw new Error("INVALID_DIVISION");
  }
  if (!file?.path || !file?.filename) {
    throw new Error("MISSING_FILE");
  }

  const leaf = path.basename(file.filename);
  const originalName = sanitizeUploadFilename(
    file.originalname || file.filename
  );
  const kind = fileKind(originalName) || fileKind(leaf);
  const mimeType =
    file.evidence?.mimeType || mimeForKind(kind) || "application/octet-stream";
  const { sha256, sizeBytes } = file.evidence?.sha256
    ? {
        sha256: file.evidence.sha256,
        sizeBytes: file.evidence.sizeBytes ?? file.size,
      }
    : await fingerprintFile(file.path);

  let objectKey = `${UNIT_PROCEDIMIENTOS_PURPOSE}/${leaf}`;
  let storageDriver = "local";
  let serverSideEncryption = "";
  let webPath = procedimientoWebUrl(leaf);

  if (isS3Driver()) {
    const stored = await putEvidenceObject({
      purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
      userId: String(user?._id || user?.id || u),
      filePath: file.path,
      originalName,
      mimeType,
      sha256,
      sizeBytes,
    });
    objectKey = stored.key;
    webPath = stored.webPath;
    storageDriver = "s3";
    serverSideEncryption = stored.putResult?.serverSideEncryption || "";
    await fsp.unlink(file.path).catch(() => {});
  } else {
    ensureUnitProcedimientosDirSync();
    const dest = path.join(UNIT_PROCEDIMIENTOS_DIR, leaf);
    if (path.resolve(file.path) !== path.resolve(dest)) {
      await fsp.mkdir(UNIT_PROCEDIMIENTOS_DIR, { recursive: true });
      await fsp.copyFile(file.path, dest);
      await fsp.unlink(file.path).catch(() => {});
    }
  }

  const rel =
    normalizeProcedimientoRelativePath(relativePath) ||
    leaf;

  const meta = await StoredFilesMongoose.create({
    purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
    objectKey,
    leaf: path.basename(objectKey),
    webPath,
    originalName,
    mimeType,
    sizeBytes,
    sha256,
    ownerUserId: String(user?._id || user?.id || ""),
    ownerEmail: String(user?.email || ""),
    unitCode: u,
    division: divisionDir,
    relativePath: rel,
    storageDriver,
    serverSideEncryption,
  });

  return {
    name: originalName,
    relativePath: rel,
    url: webPath,
    leaf: meta.leaf,
    kind,
  };
}

export async function deleteProcedimientoFile(unit, divisionDir, relativePosixRaw) {
  const u = normalizeUnitFolder(unit);
  if (!u) {
    return { error: "invalid_unit" };
  }
  if (!UNIT_FILES_PROC_DIVISIONS.has(divisionDir)) {
    return { error: "invalid_division" };
  }

  const norm = normalizeProcedimientoRelativePath(relativePosixRaw);
  if (!norm) {
    return { error: "invalid_path" };
  }

  const doc = await StoredFilesMongoose.findOne({
    purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
    unitCode: u,
    division: divisionDir,
    relativePath: norm,
    voidedAt: null,
  });

  if (!doc) {
    return { error: "not_found" };
  }

  const kind = fileKind(doc.originalName || doc.leaf);
  if (!kind) {
    return { error: "invalid_type" };
  }

  try {
    const driver = getStorageDriver();
    await driver.deleteObject(doc.objectKey);
  } catch (e) {
    logger.warning(`deleteProcedimientoFile storage: ${e.message}`);
  }

  if (!isS3Driver()) {
    const localAbs = path.join(UNIT_PROCEDIMIENTOS_DIR, doc.leaf);
    try {
      if (fs.existsSync(localAbs)) {
        fs.unlinkSync(localAbs);
      }
    } catch (e) {
      logger.warning(`deleteProcedimientoFile local: ${e.message}`);
    }
  }

  doc.voidedAt = new Date();
  await doc.save();
  return { error: null };
}

export async function findUnitProcedimientoByLeaf(leaf) {
  return StoredFilesMongoose.findOne({
    purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
    leaf: String(leaf),
    voidedAt: null,
  }).lean();
}

export function userMayAccessUnitProcedimiento(user, stored) {
  if (!user || !stored) return false;
  const userUnit = String(user.unit || "")
    .trim()
    .toUpperCase();
  const fileUnit = String(stored.unitCode || "")
    .trim()
    .toUpperCase();
  if (!userUnit || !fileUnit) return false;
  return userUnit === fileUnit;
}

export {
  UNIT_PROCEDIMIENTOS_PURPOSE,
  UPLOADED_UNIT_PROCEDIMIENTOS_PREFIX,
};
