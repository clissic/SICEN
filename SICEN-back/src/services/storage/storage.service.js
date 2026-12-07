import env from "../../config/env.config.js";
import { logger } from "../../utils/logger.js";
import { createLocalDriver, ensureStorageRootSync } from "./local.driver.js";
import { createS3Driver } from "./s3.driver.js";
import {
  buildObjectKey,
  leafFromObjectKey,
  webPathForPurposeLeaf,
} from "./objectKey.js";

let driverSingleton = null;

export function getStorageConfig() {
  return {
    driver: env.storageDriver,
    bucket: env.s3Bucket,
    region: env.s3Region,
    endpoint: env.s3Endpoint,
    forcePathStyle: env.s3ForcePathStyle,
    accessKeyId: env.s3AccessKeyId,
    secretAccessKey: env.s3SecretAccessKey,
    serverSideEncryption: env.s3ServerSideEncryption,
    kmsKeyId: env.s3KmsKeyId,
    sendChecksum: env.s3SendChecksum,
    signedUrlTtlSeconds: env.s3SignedUrlTtlSeconds,
    uploadsPerUserPerDay: env.storageUploadsPerUserPerDay,
  };
}

export function validateStorageConfigOrExit(config = getStorageConfig()) {
  if (config.driver !== "s3") return;
  const missing = [];
  if (!config.bucket) missing.push("S3_BUCKET");
  if (!config.region) missing.push("S3_REGION");
  if (missing.length) {
    console.error(
      `[SICEN-back] STORAGE_DRIVER=s3 requiere: ${missing.join(", ")}.`
    );
    process.exit(1);
  }
  if (
    config.serverSideEncryption === "aws:kms" &&
    !config.kmsKeyId &&
    !config.endpoint
  ) {
    logger.warning(
      "[storage] S3_SERVER_SIDE_ENCRYPTION=aws:kms sin KMS_KEY_ID; S3 usará la clave default de la cuenta si existe."
    );
  }
}

export function createStorageDriver(config = getStorageConfig(), deps = {}) {
  if (config.driver === "s3") {
    return deps.s3Driver || createS3Driver(config, deps.s3Client);
  }
  ensureStorageRootSync();
  return deps.localDriver || createLocalDriver();
}

export function getStorageDriver() {
  if (!driverSingleton) {
    driverSingleton = createStorageDriver();
  }
  return driverSingleton;
}

export function resetStorageDriverForTests() {
  driverSingleton = null;
}

export function setStorageDriverForTests(driver) {
  driverSingleton = driver;
}

export async function putEvidenceObject({
  purpose,
  userId,
  filePath,
  originalName,
  mimeType,
  sha256,
  sizeBytes,
  driver = getStorageDriver(),
  now = new Date(),
}) {
  const { key, leaf, purpose: purposePart } = buildObjectKey({
    purpose,
    userId,
    originalName,
    mimeType,
    now,
  });
  const putResult = await driver.putObject({
    key,
    filePath,
    contentType: mimeType,
    sha256,
    sizeBytes,
  });

  const head = await driver.headObject(key);
  if (!head?.exists) {
    throw new Error("HeadObject: el objeto no existe tras la subida.");
  }
  if (
    sizeBytes != null &&
    head.contentLength != null &&
    Number(head.contentLength) !== Number(sizeBytes)
  ) {
    throw new Error(
      `HeadObject: tamaño distinto (esperado ${sizeBytes}, got ${head.contentLength}).`
    );
  }
  if (
    head.contentType &&
    mimeType &&
    head.contentType !== "application/octet-stream" &&
    head.contentType !== mimeType
  ) {
    throw new Error(
      `HeadObject: content-type distinto (esperado ${mimeType}, got ${head.contentType}).`
    );
  }
  if (
    sha256 &&
    head.checksumSHA256 &&
    String(head.checksumSHA256).toLowerCase() !== String(sha256).toLowerCase()
  ) {
    throw new Error("HeadObject: ChecksumSHA256 no coincide con el hash local.");
  }

  return {
    key,
    leaf,
    purpose: purposePart,
    webPath: webPathForPurposeLeaf(purposePart, leaf),
    putResult,
    head,
  };
}

export async function resolveStoredObject({
  purpose,
  leaf,
  objectKey,
  driver = getStorageDriver(),
}) {
  const key =
    objectKey ||
    (purpose && leaf ? await findKeyHint(purpose, leaf) : null);
  if (!key) {
    const legacyKey = purpose && leaf ? `${purpose}/${leaf}` : null;
    if (legacyKey && (await driver.exists(legacyKey))) {
      return { key: legacyKey, leaf: leafFromObjectKey(legacyKey) };
    }
    return null;
  }
  if (!(await driver.exists(key))) return null;
  return { key, leaf: leafFromObjectKey(key) };
}

async function findKeyHint() {
  return null;
}

export async function getSignedDownloadUrlForKey(
  key,
  expiresInSeconds = getStorageConfig().signedUrlTtlSeconds
) {
  const driver = getStorageDriver();
  if (driver.name !== "s3") return null;
  return driver.getSignedDownloadUrl(key, expiresInSeconds);
}

export function isS3Driver() {
  return getStorageConfig().driver === "s3";
}

export function isLocalDriver() {
  return getStorageConfig().driver !== "s3";
}
