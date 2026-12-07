import fs from "node:fs/promises";
import { StoredFilesMongoose } from "../DAO/models/mongoose/storedFiles.mongoose.js";
import { logger } from "../utils/logger.js";
import {
  getStorageConfig,
  getStorageDriver,
  putEvidenceObject,
  isS3Driver,
  isLocalDriver,
} from "./storage/storage.service.js";
import { leafFromObjectKey } from "./storage/objectKey.js";

const BLOCKED_MIME = new Set([
  "image/svg+xml",
  "text/html",
  "application/xhtml+xml",
]);

export function assertAllowedEvidenceMime(mimeType) {
  const mime = String(mimeType || "").toLowerCase();
  if (!mime || BLOCKED_MIME.has(mime) || mime.includes("svg")) {
    const err = new Error("Tipo de archivo no permitido.");
    err.code = "STORAGE_MIME_REJECTED";
    throw err;
  }
}

export async function countUploadsForUserToday(ownerUserId, now = new Date()) {
  if (!ownerUserId) return 0;
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return StoredFilesMongoose.countDocuments({
    ownerUserId: String(ownerUserId),
    createdAt: { $gte: start, $lt: end },
    voidedAt: null,
  });
}

export async function assertUploadQuota(ownerUserId) {
  const limit = getStorageConfig().uploadsPerUserPerDay;
  if (!limit || limit <= 0) return;
  const count = await countUploadsForUserToday(ownerUserId);
  if (count >= limit) {
    const err = new Error(
      `Se alcanzó el límite de ${limit} subidas de evidencia por día.`
    );
    err.code = "STORAGE_UPLOAD_LIMIT";
    throw err;
  }
}

export async function registerStoredFile(doc) {
  return StoredFilesMongoose.create(doc);
}

export async function findStoredFileByPurposeLeaf(purpose, leaf) {
  return StoredFilesMongoose.findOne({
    purpose: String(purpose),
    leaf: String(leaf),
    voidedAt: null,
  })
    .sort({ createdAt: -1 })
    .lean();
}

export async function findStoredFileByWebPath(webPath) {
  return StoredFilesMongoose.findOne({
    webPath: String(webPath),
    voidedAt: null,
  }).lean();
}

export async function findStoredFileByObjectKey(objectKey) {
  return StoredFilesMongoose.findOne({
    objectKey: String(objectKey),
    voidedAt: null,
  }).lean();
}

async function commitS3File(file, purpose, ownerUserId, ownerEmail) {
  const mimeType =
    file.evidence?.mimeType || file.mimetype || "application/octet-stream";
  const sizeBytes = file.evidence?.sizeBytes ?? file.size;
  const sha256 = file.evidence?.sha256;
  const driver = getStorageDriver();
  const stored = await putEvidenceObject({
    purpose,
    userId: ownerUserId || "anonymous",
    filePath: file.path,
    originalName: file.originalname,
    mimeType,
    sha256,
    sizeBytes,
    driver,
  });
  const meta = await registerStoredFile({
    purpose: stored.purpose,
    objectKey: stored.key,
    leaf: stored.leaf,
    webPath: stored.webPath,
    originalName: String(file.originalname || ""),
    mimeType,
    sizeBytes,
    sha256,
    ownerUserId,
    ownerEmail,
    storageDriver: "s3",
    serverSideEncryption: stored.putResult?.serverSideEncryption || "",
  });
  file.storageKey = stored.key;
  file.webUrl = stored.webPath;
  file.storedFileId = String(meta._id);
  file.filename = stored.leaf;
  if (file.path) await fs.unlink(file.path).catch(() => {});
  return meta;
}

export async function commitUploadedFiles({
  files,
  purpose,
  user,
  maxBytes,
}) {
  if (!Array.isArray(files) || files.length === 0) {
    return { ok: true, records: [] };
  }

  if (isLocalDriver()) {
    for (const file of files) {
      const mimeType =
        file.evidence?.mimeType || file.mimetype || "application/octet-stream";
      assertAllowedEvidenceMime(mimeType);
      const sizeBytes = file.evidence?.sizeBytes ?? file.size;
      if (maxBytes != null && sizeBytes > maxBytes) {
        return {
          ok: false,
          error: Object.assign(
            new Error("El archivo supera el tamaño máximo permitido."),
            { code: "STORAGE_SIZE_REJECTED" }
          ),
        };
      }
    }
    return { ok: true, records: [] };
  }

  const ownerUserId = String(user?._id || user?.id || "");
  const ownerEmail = String(user?.email || "");
  const records = [];

  try {
    await assertUploadQuota(ownerUserId);

    for (const file of files) {
      const mimeType =
        file.evidence?.mimeType || file.mimetype || "application/octet-stream";
      assertAllowedEvidenceMime(mimeType);
      const sizeBytes = file.evidence?.sizeBytes ?? file.size;
      if (maxBytes != null && sizeBytes > maxBytes) {
        const err = new Error("El archivo supera el tamaño máximo permitido.");
        err.code = "STORAGE_SIZE_REJECTED";
        throw err;
      }
      if (!file.evidence?.sha256) {
        throw new Error("Falta la huella SHA-256 del archivo.");
      }

      const meta = await commitS3File(
        file,
        purpose,
        ownerUserId,
        ownerEmail
      );
      records.push(meta);
    }

    return { ok: true, records };
  } catch (error) {
    logger.error(`[storage] commitUploadedFiles: ${error.message}`);
    for (const file of files) {
      if (file?.path) await fs.unlink(file.path).catch(() => {});
    }
    return { ok: false, error };
  }
}

export async function commitUploadedFilesOrRespond(
  files,
  purpose,
  user,
  res,
  maxBytes
) {
  const result = await commitUploadedFiles({ files, purpose, user, maxBytes });
  if (result.ok) return true;
  const code = result.error?.code;
  if (code === "STORAGE_UPLOAD_LIMIT") {
    res.status(429).json({
      ok: false,
      status: "failed",
      msg: result.error.message,
    });
    return false;
  }
  if (code === "STORAGE_MIME_REJECTED" || code === "STORAGE_SIZE_REJECTED") {
    res.status(400).json({
      ok: false,
      status: "failed",
      msg: result.error.message,
    });
    return false;
  }
  res.status(500).json({
    ok: false,
    status: "failed",
    msg: "No se pudo guardar el archivo en el almacenamiento.",
  });
  return false;
}

export function legacyObjectKey(purpose, leaf) {
  return `${purpose}/${leaf}`;
}

export { leafFromObjectKey, isLocalDriver, isS3Driver };
