import { createHash, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import { fileTypeFromFile } from "file-type";
import { logger } from "./logger.js";

const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

export async function fingerprintFile(filePath) {
  const hash = createHash("sha256");
  let sizeBytes = 0;
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
    sizeBytes += chunk.length;
  }
  return { sha256: hash.digest("hex"), sizeBytes };
}

export async function verifyFileSha256(filePath, expectedSha256) {
  const expected = String(expectedSha256 ?? "").trim().toLowerCase();
  if (!SHA256_HEX_PATTERN.test(expected)) return false;
  try {
    const { sha256 } = await fingerprintFile(filePath);
    return timingSafeEqual(Buffer.from(sha256), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function describeUploadedFile(file, uploadedBy) {
  const { sha256, sizeBytes } = await fingerprintFile(file.path);
  const detected = await fileTypeFromFile(file.path);
  return {
    sha256,
    sizeBytes,
    mimeType: detected?.mime ?? file.mimetype ?? "application/octet-stream",
    uploadedBy: String(uploadedBy ?? ""),
    uploadedAt: new Date(),
  };
}

export async function attachEvidenceToFiles(files, uploadedBy) {
  for (const file of files) {
    file.evidence = await describeUploadedFile(file, uploadedBy);
  }
}

export async function attachEvidenceOrRespond(files, uploadedBy, res) {
  try {
    await attachEvidenceToFiles(files, uploadedBy);
    return true;
  } catch (error) {
    logger.error("No se pudo calcular la huella SHA-256: " + error.message);
    for (const file of files) {
      await fs.unlink(file.path).catch(() => {});
    }
    res.status(500).json({
      ok: false,
      status: "failed",
      msg: "No se pudo calcular la huella de los archivos subidos.",
    });
    return false;
  }
}

export function evidenceRecordForFile(file, url) {
  return {
    url: file.webUrl || url,
    ...file.evidence,
    storageKey: file.storageKey || "",
    originalName: String(file.originalname || ""),
  };
}

export function evidenceRecordsForFiles(files, urls) {
  return files
    .map((file, index) =>
      file?.evidence && urls[index]
        ? evidenceRecordForFile(file, urls[index])
        : null
    )
    .filter(Boolean);
}

export function evidenceRecordsAfterSlotUpdate({
  existingProves,
  existingEvidence,
  slotActions,
  slotFiles,
  finalUrls,
}) {
  const candidates = [];
  for (let index = 0; index < 3; index++) {
    const action = slotActions[index] || "keep";
    if (action === "remove") continue;
    if (action === "replace") {
      const file = slotFiles[index];
      if (file) candidates.push(file.evidence ? { ...file.evidence } : null);
      continue;
    }
    const existingUrl = existingProves[index];
    if (existingUrl) {
      const kept = existingEvidence.find((record) => record.url === existingUrl);
      candidates.push(kept ? plainRecord(kept) : null);
    }
  }
  if (candidates.length !== finalUrls.length) {
    logger.warn(
      "Las pruebas finales no coinciden con los registros de evidencia; se descartan los hashes de esta edición."
    );
    return [];
  }
  return candidates
    .map((candidate, index) =>
      candidate ? { ...candidate, url: finalUrls[index] } : null
    )
    .filter(Boolean);
}

function plainRecord(record) {
  return typeof record.toObject === "function" ? record.toObject() : { ...record };
}

export function collectSupersededEvidence({
  existingProves,
  existingEvidence,
  slotActions,
  supersededBy = "",
  now = new Date(),
}) {
  const proves = Array.isArray(existingProves) ? existingProves : [];
  const evidence = Array.isArray(existingEvidence) ? existingEvidence : [];
  const superseded = [];
  for (let index = 0; index < 3; index++) {
    const action = slotActions?.[index] || "keep";
    if (action !== "replace" && action !== "remove") continue;
    const existingUrl = proves[index];
    if (!existingUrl) continue;
    const matched = evidence.find((record) => record.url === existingUrl);
    if (!matched) continue;
    superseded.push({
      ...plainRecord(matched),
      supersededAt: now,
      supersededBy: String(supersededBy ?? ""),
      reason: action,
    });
  }
  return superseded;
}

export function asPreviousEvidenceRecord(
  record,
  { reason, supersededBy = "", url, now = new Date() } = {}
) {
  if (!record) return null;
  const plain = plainRecord(record);
  return {
    ...plain,
    url: url || plain.url,
    supersededAt: now,
    supersededBy: String(supersededBy ?? ""),
    reason: reason === "remove" ? "remove" : "replace",
  };
}
