import { createReadStream } from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  EVIDENCE_PACKAGE_MANIFEST_NAME,
  EVIDENCE_PACKAGE_PUBLIC_KEY_NAME,
  EVIDENCE_PACKAGE_SHA256SUMS_NAME,
  EVIDENCE_PACKAGE_SIGNATURE_NAME,
} from "../constants/evidencePackage.js";
import { buildCustodyEntryHash } from "./custodyAudit.js";
import {
  parseSha256Sums,
  verifySha256SumsSignature,
} from "./evidencePackageSigning.js";

const execFileAsync = promisify(execFile);

async function sha256File(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

async function readJson(filePath) {
  const raw = await fsp.readFile(filePath, "utf8");
  return JSON.parse(raw);
}

export async function extractZipToTemp(zipPath) {
  const dest = await fsp.mkdtemp(
    path.join(os.tmpdir(), "sicen-evidence-verify-")
  );
  try {
    await execFileAsync("unzip", ["-qq", "-o", zipPath, "-d", dest]);
    return dest;
  } catch (error) {
    await fsp.rm(dest, { recursive: true, force: true }).catch(() => {});
    const err = new Error(
      "No se pudo descomprimir el paquete. Se requiere la utilidad unzip."
    );
    err.cause = error;
    err.status = 400;
    throw err;
  }
}

export async function verifyEvidencePackageDirectory(dir, options = {}) {
  const issues = [];
  const sha256SumsPath = path.join(dir, EVIDENCE_PACKAGE_SHA256SUMS_NAME);
  const signaturePath = path.join(dir, EVIDENCE_PACKAGE_SIGNATURE_NAME);
  const publicKeyPath = path.join(dir, EVIDENCE_PACKAGE_PUBLIC_KEY_NAME);
  const manifestPath = path.join(dir, EVIDENCE_PACKAGE_MANIFEST_NAME);
  const custodyPath = path.join(dir, "custody", "chain.json");

  let sha256SumsText = "";
  try {
    sha256SumsText = await fsp.readFile(sha256SumsPath, "utf8");
  } catch {
    issues.push({ code: "missing_sha256sums", ok: false });
    return { ok: false, issues };
  }

  let listed;
  try {
    listed = parseSha256Sums(sha256SumsText);
  } catch (error) {
    issues.push({
      code: "invalid_sha256sums",
      ok: false,
      detail: error.message,
    });
    return { ok: false, issues };
  }

  for (const entry of listed) {
    const absolute = path.join(dir, entry.relativePath);
    try {
      const actual = await sha256File(absolute);
      if (actual !== entry.sha256) {
        issues.push({
          code: "file_hash_mismatch",
          ok: false,
          path: entry.relativePath,
          expected: entry.sha256,
          actual,
        });
      }
    } catch {
      issues.push({
        code: "missing_listed_file",
        ok: false,
        path: entry.relativePath,
      });
    }
  }

  let signatureDoc = null;
  try {
    signatureDoc = await readJson(signaturePath);
  } catch {
    issues.push({ code: "missing_signature", ok: false });
  }

  let publicKeyPem = options.publicKeyPem || "";
  if (!publicKeyPem) {
    try {
      publicKeyPem = await fsp.readFile(publicKeyPath, "utf8");
    } catch {
      issues.push({ code: "missing_public_key", ok: false });
    }
  }

  if (signatureDoc && publicKeyPem) {
    const sig = verifySha256SumsSignature(
      sha256SumsText,
      signatureDoc,
      publicKeyPem
    );
    if (!sig.ok) {
      issues.push({
        code: "signature_invalid",
        ok: false,
        reason: sig.reason,
      });
    }
  }

  let manifest = null;
  try {
    manifest = await readJson(manifestPath);
  } catch {
    issues.push({ code: "missing_manifest", ok: false });
  }

  let custody = null;
  try {
    custody = await readJson(custodyPath);
    const entries = Array.isArray(custody.entries) ? custody.entries : [];
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      const expectedHash = buildCustodyEntryHash({
        sequence: entry.sequence,
        prevEntryHash: entry.prevEntryHash,
        at: entry.at,
        actorEmail: entry.actorEmail,
        actorRole: entry.actorRole,
        actorUserId: entry.actorUserId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        evidenceUrl: entry.evidenceUrl,
        beforeHash: entry.beforeHash,
        afterHash: entry.afterHash,
        ip: entry.ip,
        userAgent: entry.userAgent,
      });
      if (String(entry.entryHash) !== expectedHash) {
        issues.push({
          code: "custody_entry_hash_mismatch",
          ok: false,
          sequence: entry.sequence,
        });
      }
      if (index > 0) {
        const prev = entries[index - 1];
        if (
          Number(entry.sequence) === Number(prev.sequence) + 1 &&
          String(entry.prevEntryHash) !== String(prev.entryHash)
        ) {
          issues.push({
            code: "custody_prev_hash_mismatch",
            ok: false,
            sequence: entry.sequence,
          });
        }
      }
    }
  } catch {
    issues.push({ code: "missing_custody_chain", ok: false });
  }

  const ok = issues.length === 0;
  return {
    ok,
    issues,
    manifest,
    custody,
    filesChecked: listed.length,
  };
}

export async function verifyEvidencePackageZip(zipPath, options = {}) {
  const dir = await extractZipToTemp(zipPath);
  try {
    return await verifyEvidencePackageDirectory(dir, {
      ...options,
      allowPartialCustodyChain: true,
    });
  } finally {
    await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}
