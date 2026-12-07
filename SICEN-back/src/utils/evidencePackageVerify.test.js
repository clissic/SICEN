import { createWriteStream } from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import archiver from "archiver";
import {
  buildCustodyEntryHash,
  CUSTODY_GENESIS_HASH,
} from "./custodyAudit.js";
import {
  buildSha256SumsLines,
  resetEvidencePackageSigningCache,
  sha256HexOfBuffer,
  signSha256Sums,
} from "./evidencePackageSigning.js";
import {
  verifyEvidencePackageDirectory,
  verifyEvidencePackageZip,
} from "./evidencePackageVerify.js";
import { resolveEvidencePackageSigning } from "../config/evidencePackageSigning.config.js";

async function zipDir(sourceDir, zipPath) {
  const output = createWriteStream(zipPath);
  const archive = archiver("zip", { zlib: { level: 9 } });
  const done = new Promise((resolve, reject) => {
    output.on("close", resolve);
    archive.on("error", reject);
  });
  archive.pipe(output);
  archive.directory(sourceDir, false);
  await archive.finalize();
  await done;
}

async function buildSamplePackageDir() {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
  const publicPem = publicKey.export({ type: "spki", format: "pem" }).toString();
  const signing = resolveEvidencePackageSigning({
    EVIDENCE_PACKAGE_PRIVATE_KEY: privatePem,
    EVIDENCE_PACKAGE_PUBLIC_KEY: publicPem,
    EVIDENCE_PACKAGE_KEY_VERSION: "test-v1",
  });

  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "sicen-pkg-verify-"));
  const evidenceBody = Buffer.from("contenido-de-prueba");
  const evidencePath = "evidence/001-prueba.txt";
  await fsp.mkdir(path.join(dir, "evidence"), { recursive: true });
  await fsp.writeFile(path.join(dir, evidencePath), evidenceBody);

  const at = new Date("2026-01-01T12:00:00.000Z");
  const entryFields = {
    sequence: 1,
    prevEntryHash: CUSTODY_GENESIS_HASH,
    at,
    actorEmail: "admin@example.com",
    actorRole: "admin",
    actorUserId: "1",
    action: "upload",
    entityType: "carFine",
    entityId: "42",
    evidenceUrl: "/uploads/carFineProves/x.jpg",
    beforeHash: "",
    afterHash: "b".repeat(64),
    ip: "127.0.0.1",
    userAgent: "vitest",
  };
  const entryHash = buildCustodyEntryHash(entryFields);
  const custody = {
    entityType: "carFine",
    entityId: "42",
    chainIntact: true,
    entries: [{ ...entryFields, entryHash }],
  };
  await fsp.mkdir(path.join(dir, "custody"), { recursive: true });
  await fsp.writeFile(
    path.join(dir, "custody/chain.json"),
    JSON.stringify(custody, null, 2)
  );

  const manifest = {
    formatVersion: 1,
    caseType: "carFine",
    caseId: "42",
    generatedAtUtc: "2026-01-01T12:00:00.000Z",
    files: [
      {
        name: evidencePath,
        sha256: sha256HexOfBuffer(evidenceBody),
        sizeBytes: evidenceBody.length,
      },
    ],
  };
  await fsp.writeFile(
    path.join(dir, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  );
  await fsp.writeFile(path.join(dir, "publickey.pem"), publicPem);

  const hashed = [
    {
      relativePath: evidencePath,
      sha256: sha256HexOfBuffer(evidenceBody),
    },
    {
      relativePath: "custody/chain.json",
      sha256: sha256HexOfBuffer(
        Buffer.from(JSON.stringify(custody, null, 2))
      ),
    },
    {
      relativePath: "manifest.json",
      sha256: sha256HexOfBuffer(
        Buffer.from(JSON.stringify(manifest, null, 2))
      ),
    },
    {
      relativePath: "publickey.pem",
      sha256: sha256HexOfBuffer(Buffer.from(publicPem)),
    },
  ].sort((a, b) => a.relativePath.localeCompare(b.relativePath));

  const sha256SumsText = buildSha256SumsLines(hashed) + "\n";
  await fsp.writeFile(path.join(dir, "SHA256SUMS"), sha256SumsText);
  const signature = signSha256Sums(sha256SumsText, signing);
  await fsp.writeFile(
    path.join(dir, "SIGNATURE.json"),
    JSON.stringify(signature, null, 2)
  );

  return { dir, publicPem, evidencePath };
}

afterEach(() => {
  resetEvidencePackageSigningCache();
});

describe("evidencePackageVerify", () => {
  it("declara íntegro un paquete sin alteraciones", async () => {
    const { dir, publicPem } = await buildSamplePackageDir();
    try {
      const result = await verifyEvidencePackageDirectory(dir, {
        publicKeyPem: publicPem,
      });
      expect(result.ok).toBe(true);
      expect(result.issues).toEqual([]);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });

  it("falla si se altera un byte de un archivo listado", async () => {
    const { dir, publicPem, evidencePath } = await buildSamplePackageDir();
    try {
      const absolute = path.join(dir, evidencePath);
      const original = await fsp.readFile(absolute);
      original[0] = original[0] ^ 0xff;
      await fsp.writeFile(absolute, original);

      const result = await verifyEvidencePackageDirectory(dir, {
        publicKeyPem: publicPem,
      });
      expect(result.ok).toBe(false);
      expect(
        result.issues.some((issue) => issue.code === "file_hash_mismatch")
      ).toBe(true);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
    }
  });

  it("falla la verificación del ZIP si se altera un byte dentro del archivo", async () => {
    const { dir, publicPem, evidencePath } = await buildSamplePackageDir();
    const zipPath = path.join(os.tmpdir(), `sicen-pkg-${Date.now()}.zip`);
    try {
      const absolute = path.join(dir, evidencePath);
      const original = await fsp.readFile(absolute);
      original[3] = original[3] ^ 0x01;
      await fsp.writeFile(absolute, original);
      await zipDir(dir, zipPath);
      const result = await verifyEvidencePackageZip(zipPath, {
        publicKeyPem: publicPem,
      });
      expect(result.ok).toBe(false);
      expect(
        result.issues.some((issue) => issue.code === "file_hash_mismatch")
      ).toBe(true);
    } finally {
      await fsp.rm(dir, { recursive: true, force: true });
      await fsp.unlink(zipPath).catch(() => {});
    }
  });
});
