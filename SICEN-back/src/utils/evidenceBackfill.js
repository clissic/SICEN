import path from "node:path";
import { fileTypeFromFile } from "file-type";
import { fingerprintFile, verifyFileSha256 } from "./evidenceHash.js";
import { toFineDatetimeUtc } from "./fineDatetime.js";

const EMPTY_RESULT = Object.freeze({ set: {}, added: 0, missing: [] });

function storedPathFromUrl(directory, url) {
  return path.join(directory, path.posix.basename(String(url ?? "")));
}

export async function describeStoredFile(filePath) {
  try {
    const { sha256, sizeBytes } = await fingerprintFile(filePath);
    const detected = await fileTypeFromFile(filePath);
    return {
      sha256,
      sizeBytes,
      mimeType: detected?.mime ?? "application/octet-stream",
    };
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function backfillRecord(url, described, now) {
  return {
    url,
    ...described,
    uploadedBy: "",
    uploadedAt: now,
    origin: "backfill",
  };
}

export async function buildFineBackfill(doc, directory, now = new Date()) {
  const known = new Set((doc.fine_proves_evidence ?? []).map((r) => r.url));
  const added = [];
  const missing = [];
  for (const url of doc.fine_proves ?? []) {
    if (known.has(url)) continue;
    const described = await describeStoredFile(storedPathFromUrl(directory, url));
    if (described) added.push(backfillRecord(url, described, now));
    else missing.push(url);
  }
  const set = {};
  if (added.length > 0) {
    set.fine_proves_evidence = [...(doc.fine_proves_evidence ?? []), ...added];
  }
  if (!doc.fine_datetime_utc) {
    const datetime = toFineDatetimeUtc(doc.fine_date, doc.fine_time);
    if (datetime) set.fine_datetime_utc = datetime;
  }
  return { set, added: added.length, missing };
}

export async function buildInspectionBackfill(doc, directory, now = new Date()) {
  if (!doc.inspectionPDF || doc.inspectionPDFEvidence?.sha256) {
    return EMPTY_RESULT;
  }
  const described = await describeStoredFile(
    storedPathFromUrl(directory, doc.inspectionPDF)
  );
  if (!described) return { set: {}, added: 0, missing: [doc.inspectionPDF] };
  return {
    set: { inspectionPDFEvidence: backfillRecord(doc.inspectionPDF, described, now) },
    added: 1,
    missing: [],
  };
}

export async function buildRequestDocumentBackfill(doc, field, directory) {
  const meta = doc[field];
  if (!meta?.storedName || meta.sha256) return EMPTY_RESULT;
  const described = await describeStoredFile(path.join(directory, meta.storedName));
  if (!described) return { set: {}, added: 0, missing: [meta.storedName] };
  return {
    set: {
      [`${field}.sha256`]: described.sha256,
      [`${field}.size`]: described.sizeBytes,
      [`${field}.mimeType`]: described.mimeType,
      [`${field}.uploadedBy`]: doc.requestedBy ?? "",
      [`${field}.uploadedAt`]: doc.requestedAt ?? doc.createdAt ?? null,
    },
    added: 1,
    missing: [],
  };
}

export async function findEvidenceMismatches(records, directory) {
  const problems = [];
  for (const record of records) {
    const filePath = storedPathFromUrl(directory, record.url);
    if (!(await describeStoredFile(filePath))) {
      problems.push({ url: record.url, reason: "missing" });
    } else if (!(await verifyFileSha256(filePath, record.sha256))) {
      problems.push({ url: record.url, reason: "mismatch" });
    }
  }
  return problems;
}
