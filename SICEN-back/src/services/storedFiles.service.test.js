import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("../config/env.config.js", () => ({
  default: {
    storageDriver: "local",
    s3Bucket: "",
    s3Region: "us-east-1",
    s3Endpoint: "",
    s3ForcePathStyle: false,
    s3AccessKeyId: "",
    s3SecretAccessKey: "",
    s3ServerSideEncryption: "AES256",
    s3KmsKeyId: "",
    s3SendChecksum: true,
    s3SignedUrlTtlSeconds: 900,
    storageUploadsPerUserPerDay: 2,
  },
}));

vi.mock("../DAO/models/mongoose/storedFiles.mongoose.js", () => ({
  StoredFilesMongoose: {
    countDocuments: vi.fn(async () => 0),
    create: vi.fn(async (doc) => ({ _id: "1", ...doc })),
    findOne: vi.fn(() => ({ sort: () => ({ lean: async () => null }) })),
  },
}));

import {
  assertAllowedEvidenceMime,
  commitUploadedFiles,
} from "./storedFiles.service.js";
import { resetStorageDriverForTests } from "./storage/storage.service.js";

describe("storedFiles.service", () => {
  beforeEach(() => {
    resetStorageDriverForTests();
  });

  it("rechaza SVG", () => {
    expect(() => assertAllowedEvidenceMime("image/svg+xml")).toThrow(
      /no permitido/i
    );
  });

  it("en local rechaza tamaño excesivo sin tocar S3", async () => {
    const result = await commitUploadedFiles({
      files: [
        {
          path: "/tmp/x",
          mimetype: "image/jpeg",
          size: 999,
          evidence: {
            mimeType: "image/jpeg",
            sizeBytes: 999,
            sha256: "a".repeat(64),
          },
        },
      ],
      purpose: "carFineProves",
      user: { _id: "u1" },
      maxBytes: 10,
    });
    expect(result.ok).toBe(false);
    expect(result.error.code).toBe("STORAGE_SIZE_REJECTED");
  });

  it("en local acepta JPEG válido sin registrar en S3", async () => {
    const result = await commitUploadedFiles({
      files: [
        {
          path: "/tmp/x",
          mimetype: "image/jpeg",
          size: 4,
          evidence: {
            mimeType: "image/jpeg",
            sizeBytes: 4,
            sha256: "b".repeat(64),
          },
        },
      ],
      purpose: "carFineProves",
      user: { _id: "u1" },
      maxBytes: 10,
    });
    expect(result.ok).toBe(true);
    expect(result.records).toEqual([]);
  });
});
