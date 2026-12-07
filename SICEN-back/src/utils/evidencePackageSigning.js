import { createHash, sign, verify, createPublicKey } from "node:crypto";
import { resolveEvidencePackageSigning } from "../config/evidencePackageSigning.config.js";

let cachedSigning = null;

export function resetEvidencePackageSigningCache() {
  cachedSigning = null;
}

export function getEvidencePackageSigning(env = process.env) {
  if (!cachedSigning) {
    cachedSigning = resolveEvidencePackageSigning(env);
  }
  return cachedSigning;
}

export function sha256HexOfBuffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

export function buildSha256SumsLines(entries) {
  return entries
    .map(({ relativePath, sha256 }) => `${sha256}  ${relativePath}`)
    .join("\n");
}

export function parseSha256Sums(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const out = [];
  for (const line of lines) {
    const match = /^([a-f0-9]{64})\s{2}(.+)$/i.exec(line);
    if (!match) {
      throw new Error(`Línea SHA256SUMS inválida: ${line}`);
    }
    out.push({
      sha256: match[1].toLowerCase(),
      relativePath: match[2],
    });
  }
  return out;
}

export function signSha256Sums(sha256SumsText, signing = getEvidencePackageSigning()) {
  if (!signing.privateKey) {
    const error = new Error(
      "No hay clave privada configurada para firmar el paquete de evidencia."
    );
    error.code = "EVIDENCE_PACKAGE_SIGNING_UNCONFIGURED";
    error.status = 503;
    throw error;
  }
  const payload = Buffer.from(String(sha256SumsText), "utf8");
  const signature = sign(null, payload, signing.privateKey);
  return {
    algorithm: signing.signingAlg,
    keyVersion: signing.keyVersion,
    signature: signature.toString("base64"),
    signedAt: new Date().toISOString(),
    payload: "SHA256SUMS",
  };
}

export function verifySha256SumsSignature(
  sha256SumsText,
  signatureDoc,
  publicKeyPem = getEvidencePackageSigning().publicKeyPem
) {
  if (!publicKeyPem) {
    return { ok: false, reason: "missing_public_key" };
  }
  if (!signatureDoc?.signature) {
    return { ok: false, reason: "missing_signature" };
  }
  try {
    const key = createPublicKey({
      key: publicKeyPem,
      format: "pem",
      type: "spki",
    });
    const ok = verify(
      null,
      Buffer.from(String(sha256SumsText), "utf8"),
      key,
      Buffer.from(String(signatureDoc.signature), "base64")
    );
    return { ok, reason: ok ? null : "signature_mismatch" };
  } catch {
    return { ok: false, reason: "invalid_public_key_or_signature" };
  }
}

export function getPublicSigningInfo(signing = getEvidencePackageSigning()) {
  return {
    algorithm: signing.signingAlg,
    keyVersion: signing.keyVersion,
    publicKeyPem: signing.publicKeyPem || "",
    configured: signing.configured,
    note:
      "ML-DSA (FIPS 204) queda pendiente hasta disponer de soporte mantenido en Node.",
  };
}
