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

const send = vi.fn();
const getSignedUrl = vi.fn(async () => "https://signed.example/object?X=1");

vi.mock("@aws-sdk/client-s3", () => {
  class PutObjectCommand {
    constructor(input) {
      this.input = input;
    }
  }
  class HeadObjectCommand {
    constructor(input) {
      this.input = input;
    }
  }
  class GetObjectCommand {
    constructor(input) {
      this.input = input;
    }
  }
  class DeleteObjectCommand {
    constructor(input) {
      this.input = input;
    }
  }
  class S3Client {
    constructor(config) {
      this.config = config;
    }
    send(command) {
      return send(command);
    }
  }
  return {
    S3Client,
    PutObjectCommand,
    HeadObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand,
  };
});

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: (...args) => getSignedUrl(...args),
}));

import { createS3Driver } from "./s3.driver.js";
import { logger } from "../../utils/logger.js";

describe("s3.driver", () => {
  let tmpDir;
  let filePath;
  let sha256;
  const sizeBytes = 4;

  beforeEach(async () => {
    send.mockReset();
    getSignedUrl.mockClear();
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-s3-"));
    filePath = path.join(tmpDir, "blob.bin");
    const body = Buffer.from("test");
    await fs.writeFile(filePath, body);
    sha256 = createHash("sha256").update(body).digest("hex");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  function driver(overrides = {}) {
    return createS3Driver(
      {
        bucket: "sicen-evidence-example",
        region: "us-east-1",
        endpoint: "http://127.0.0.1:9000",
        forcePathStyle: true,
        serverSideEncryption: "AES256",
        sendChecksum: true,
        ...overrides,
      },
      { send: (cmd) => send(cmd), config: {} }
    );
  }

  it("sube con SSE-S3 y ChecksumSHA256", async () => {
    send.mockResolvedValueOnce({ ETag: '"abc"' });
    const d = driver();
    const result = await d.putObject({
      key: "carFineProves/u/2026/03/07/x.jpg",
      filePath,
      contentType: "image/jpeg",
      sha256,
      sizeBytes,
    });
    expect(result.checksumSHA256).toBe(sha256);
    expect(result.serverSideEncryption).toBe("AES256");
    const cmd = send.mock.calls[0][0];
    expect(cmd.input.ServerSideEncryption).toBe("AES256");
    expect(cmd.input.ChecksumSHA256).toBeTruthy();
  });

  it("HeadObject confirma existencia y tamaño", async () => {
    send.mockResolvedValueOnce({
      ContentLength: sizeBytes,
      ContentType: "image/jpeg",
      ChecksumSHA256: Buffer.from(sha256, "hex").toString("base64"),
      ETag: '"x"',
    });
    const head = await driver().headObject("carFineProves/u/2026/03/07/x.jpg");
    expect(head.exists).toBe(true);
    expect(head.contentLength).toBe(sizeBytes);
    expect(head.checksumSHA256).toBe(sha256);
  });

  it("firma URL de descarga", async () => {
    const url = await driver().getSignedDownloadUrl(
      "carFineProves/u/2026/03/07/x.jpg",
      900
    );
    expect(url).toContain("signed.example");
    expect(getSignedUrl).toHaveBeenCalled();
  });

  it("reintenta sin checksum si el endpoint no lo soporta", async () => {
    send
      .mockRejectedValueOnce(new Error("ChecksumSHA256 not implemented"))
      .mockResolvedValueOnce({ ETag: '"ok"' });
    const result = await driver().putObject({
      key: "k",
      filePath,
      contentType: "image/jpeg",
      sha256,
      sizeBytes,
    });
    expect(result.checksumSent).toBe(false);
    expect(logger.warning).toHaveBeenCalled();
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("rechazo por tipo se valida fuera del driver (mime svg)", async () => {
    const { assertAllowedEvidenceMime } = await import(
      "../storedFiles.service.js"
    );
    expect(() => assertAllowedEvidenceMime("image/svg+xml")).toThrow(
      /no permitido/i
    );
  });
});
