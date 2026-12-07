import { generateKeyPairSync } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildSha256SumsLines,
  getEvidencePackageSigning,
  parseSha256Sums,
  resetEvidencePackageSigningCache,
  sha256HexOfBuffer,
  signSha256Sums,
  verifySha256SumsSignature,
} from "./evidencePackageSigning.js";

function tempKeyEnv() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  return {
    EVIDENCE_PACKAGE_SIGNING_ALG: "ed25519",
    EVIDENCE_PACKAGE_KEY_VERSION: "test-v1",
    EVIDENCE_PACKAGE_PRIVATE_KEY: privateKey
      .export({ type: "pkcs8", format: "pem" })
      .toString(),
    EVIDENCE_PACKAGE_PUBLIC_KEY: publicKey
      .export({ type: "spki", format: "pem" })
      .toString(),
  };
}

afterEach(() => {
  resetEvidencePackageSigningCache();
});

describe("evidencePackageSigning", () => {
  it("firma y verifica SHA256SUMS con Ed25519", () => {
    const env = tempKeyEnv();
    resetEvidencePackageSigningCache();
    const signing = getEvidencePackageSigning(env);
    const sums =
      buildSha256SumsLines([
        {
          relativePath: "manifest.json",
          sha256: sha256HexOfBuffer(Buffer.from("{}")),
        },
      ]) + "\n";
    const signature = signSha256Sums(sums, signing);
    expect(signature.algorithm).toBe("ed25519");
    expect(signature.keyVersion).toBe("test-v1");
    const verified = verifySha256SumsSignature(
      sums,
      signature,
      signing.publicKeyPem
    );
    expect(verified.ok).toBe(true);
  });

  it("falla la firma si se altera un byte del SHA256SUMS", () => {
    const env = tempKeyEnv();
    resetEvidencePackageSigningCache();
    const signing = getEvidencePackageSigning(env);
    const sums =
      buildSha256SumsLines([
        {
          relativePath: "a.txt",
          sha256: sha256HexOfBuffer(Buffer.from("hola")),
        },
      ]) + "\n";
    const signature = signSha256Sums(sums, signing);
    const tampered = sums.replace("hola", "holA") === sums
      ? sums.slice(0, -1) + "X"
      : sums + "x";
    const verified = verifySha256SumsSignature(
      tampered,
      signature,
      signing.publicKeyPem
    );
    expect(verified.ok).toBe(false);
  });

  it("parsea SHA256SUMS", () => {
    const hash = "a".repeat(64);
    const parsed = parseSha256Sums(`${hash}  evidence/001.jpg\n`);
    expect(parsed).toEqual([
      { sha256: hash, relativePath: "evidence/001.jpg" },
    ]);
  });
});
