import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/logger.js", () => ({
  logger: {
    warning: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("../../config/env.config.js", () => ({
  default: {
    storageDriver: "s3",
    s3Bucket: "bucket-demo",
    s3Region: "us-east-1",
    s3Endpoint: "http://127.0.0.1:9000",
    s3ForcePathStyle: true,
    s3AccessKeyId: "minioadmin",
    s3SecretAccessKey: "minioadmin",
    s3ServerSideEncryption: "AES256",
    s3KmsKeyId: "",
    s3SendChecksum: true,
    s3SignedUrlTtlSeconds: 900,
    storageUploadsPerUserPerDay: 100,
  },
}));

import {
  createStorageDriver,
  putEvidenceObject,
  resetStorageDriverForTests,
} from "./storage.service.js";

describe("storage.service putEvidenceObject", () => {
  let tmpDir;
  let filePath;
  let sha256;

  beforeEach(async () => {
    resetStorageDriverForTests();
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-put-"));
    filePath = path.join(tmpDir, "a.jpg");
    const body = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    await fs.writeFile(filePath, body);
    sha256 = createHash("sha256").update(body).digest("hex");
  });

  afterEach(async () => {
    resetStorageDriverForTests();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("sube, hace HeadObject y falla si el tamaño no coincide", async () => {
    const driver = {
      name: "s3",
      putObject: vi.fn(async ({ key }) => ({
        key,
        contentLength: 4,
        checksumSHA256: sha256,
        serverSideEncryption: "AES256",
      })),
      headObject: vi.fn(async () => ({
        exists: true,
        contentLength: 99,
        contentType: "image/jpeg",
        checksumSHA256: sha256,
      })),
    };
    await expect(
      putEvidenceObject({
        purpose: "carFineProves",
        userId: "user1",
        filePath,
        originalName: "x.jpg",
        mimeType: "image/jpeg",
        sha256,
        sizeBytes: 4,
        driver,
      })
    ).rejects.toThrow(/tamaño/i);
  });

  it("acepta subida cuando HeadObject coincide", async () => {
    const driver = {
      name: "s3",
      putObject: vi.fn(async ({ key }) => ({
        key,
        contentLength: 4,
        checksumSHA256: sha256,
        serverSideEncryption: "AES256",
      })),
      headObject: vi.fn(async () => ({
        exists: true,
        contentLength: 4,
        contentType: "image/jpeg",
        checksumSHA256: sha256,
      })),
    };
    const out = await putEvidenceObject({
      purpose: "carFineProves",
      userId: "user1",
      filePath,
      originalName: "prueba.jpg",
      mimeType: "image/jpeg",
      sha256,
      sizeBytes: 4,
      driver,
      now: new Date(Date.UTC(2026, 0, 2)),
    });
    expect(out.key.startsWith("carFineProves/user1/2026/01/02/")).toBe(true);
    expect(out.webPath.startsWith("/uploads/carFineProves/")).toBe(true);
    expect(driver.putObject).toHaveBeenCalled();
    expect(driver.headObject).toHaveBeenCalled();
  });

  it("createStorageDriver usa s3 cuando el config lo pide", () => {
    const fake = { name: "s3" };
    const d = createStorageDriver(
      {
        driver: "s3",
        bucket: "b",
        region: "us-east-1",
        serverSideEncryption: "none",
        sendChecksum: false,
      },
      { s3Driver: fake }
    );
    expect(d).toBe(fake);
  });
});
