import { generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  generatePackageParamsSchema,
  parseEvidencePackageEnv,
  resolveEvidencePackageSigning,
} from "./evidencePackageSigning.config.js";

describe("evidencePackageSigning.config", () => {
  it("acepta defaults sin claves", () => {
    const parsed = parseEvidencePackageEnv({});
    expect(parsed.signingAlg).toBe("ed25519");
    expect(parsed.keyVersion).toBe("v1");
    expect(parsed.downloadTtlSeconds).toBe(900);
  });

  it("valida PEM Ed25519 con Zod", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const resolved = resolveEvidencePackageSigning({
      EVIDENCE_PACKAGE_PRIVATE_KEY: pem.replace(/\n/g, "\\n"),
      EVIDENCE_PACKAGE_KEY_VERSION: "v2",
    });
    expect(resolved.configured).toBe(true);
    expect(resolved.keyVersion).toBe("v2");
    expect(resolved.publicKeyPem).toContain("BEGIN PUBLIC KEY");
  });

  it("rechaza alg distinto de ed25519", () => {
    expect(() =>
      parseEvidencePackageEnv({
        EVIDENCE_PACKAGE_SIGNING_ALG: "mldsa",
      })
    ).toThrow(/ed25519/i);
  });

  it("valida params de generación", () => {
    const ok = generatePackageParamsSchema.safeParse({
      entityType: "carFine",
      entityId: "12",
    });
    expect(ok.success).toBe(true);
    const bad = generatePackageParamsSchema.safeParse({
      entityType: "other",
      entityId: "12",
    });
    expect(bad.success).toBe(false);
  });
});
