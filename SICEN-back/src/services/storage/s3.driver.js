import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { logger } from "../../utils/logger.js";
import { fingerprintFile } from "../../utils/evidenceHash.js";

function hexToBase64(hex) {
  return Buffer.from(String(hex), "hex").toString("base64");
}

export function createS3ClientFromConfig(config) {
  const clientConfig = {
    region: config.region,
    forcePathStyle: config.forcePathStyle,
  };
  if (config.endpoint) {
    clientConfig.endpoint = config.endpoint;
  }
  if (config.accessKeyId && config.secretAccessKey) {
    clientConfig.credentials = {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    };
  }
  return new S3Client(clientConfig);
}

export function createS3Driver(config, client = createS3ClientFromConfig(config)) {
  const bucket = config.bucket;
  const sse = config.serverSideEncryption;
  const sendChecksum = config.sendChecksum;

  function encryptionInput() {
    if (!sse || sse === "none") return {};
    if (sse === "aws:kms") {
      const out = { ServerSideEncryption: "aws:kms" };
      if (config.kmsKeyId) out.SSEKMSKeyId = config.kmsKeyId;
      return out;
    }
    return { ServerSideEncryption: "AES256" };
  }

  async function putWithOptions(params, { withChecksum, withEncryption }) {
    const input = {
      Bucket: bucket,
      Key: params.key,
      Body: createReadStream(params.filePath),
      ContentType: params.contentType || "application/octet-stream",
      ContentLength: params.sizeBytes,
    };
    if (withEncryption) Object.assign(input, encryptionInput());
    if (withChecksum && params.sha256) {
      input.ChecksumAlgorithm = "SHA256";
      input.ChecksumSHA256 = hexToBase64(params.sha256);
    }
    return client.send(new PutObjectCommand(input));
  }

  return {
    name: "s3",
    client,
    async putObject({ key, filePath, contentType, sha256, sizeBytes }) {
      let digest = sha256;
      let size = sizeBytes;
      if (!digest || size == null) {
        const finger = await fingerprintFile(filePath);
        digest = finger.sha256;
        size = finger.sizeBytes;
      }

      let usedChecksum = sendChecksum;
      let usedEncryption = Boolean(sse && sse !== "none");
      let result;
      try {
        result = await putWithOptions(
          { key, filePath, contentType, sha256: digest, sizeBytes: size },
          { withChecksum: usedChecksum, withEncryption: usedEncryption }
        );
      } catch (error) {
        const msg = String(error?.message || error);
        if (usedChecksum && /checksum|ChecksumSHA256|InvalidRequest/i.test(msg)) {
          logger.warning(
            `[storage:s3] El endpoint no aceptó ChecksumSHA256 (${msg}). Se reintenta sin checksum de S3; se conserva el SHA-256 propio.`
          );
          usedChecksum = false;
          result = await putWithOptions(
            { key, filePath, contentType, sha256: digest, sizeBytes: size },
            { withChecksum: false, withEncryption: usedEncryption }
          );
        } else if (
          usedEncryption &&
          /encryption|SSE|KMS|NotImplemented|InvalidArgument/i.test(msg)
        ) {
          logger.warning(
            `[storage:s3] El endpoint no aceptó cifrado SSE (${msg}). Se reintenta sin SSE; se conserva el SHA-256 propio.`
          );
          usedEncryption = false;
          try {
            result = await putWithOptions(
              { key, filePath, contentType, sha256: digest, sizeBytes: size },
              { withChecksum: usedChecksum, withEncryption: false }
            );
          } catch (inner) {
            const innerMsg = String(inner?.message || inner);
            if (
              usedChecksum &&
              /checksum|ChecksumSHA256|InvalidRequest/i.test(innerMsg)
            ) {
              logger.warning(
                `[storage:s3] Reintento final sin SSE ni ChecksumSHA256 (${innerMsg}).`
              );
              usedChecksum = false;
              result = await putWithOptions(
                { key, filePath, contentType, sha256: digest, sizeBytes: size },
                { withChecksum: false, withEncryption: false }
              );
            } else {
              throw inner;
            }
          }
        } else {
          throw error;
        }
      }

      return {
        key,
        etag: result?.ETag || "",
        contentType: contentType || "application/octet-stream",
        contentLength: size,
        checksumSHA256: digest,
        serverSideEncryption: usedEncryption ? sse : null,
        checksumSent: usedChecksum,
      };
    },
    async headObject(key) {
      try {
        const out = await client.send(
          new HeadObjectCommand({ Bucket: bucket, Key: key })
        );
        let checksumSHA256 = null;
        if (out.ChecksumSHA256) {
          checksumSHA256 = Buffer.from(out.ChecksumSHA256, "base64").toString(
            "hex"
          );
        }
        return {
          key,
          contentLength: Number(out.ContentLength || 0),
          contentType: out.ContentType || "application/octet-stream",
          checksumSHA256,
          etag: out.ETag || "",
          serverSideEncryption: out.ServerSideEncryption || null,
          exists: true,
        };
      } catch (error) {
        if (
          error?.name === "NotFound" ||
          error?.$metadata?.httpStatusCode === 404
        ) {
          return { key, exists: false };
        }
        throw error;
      }
    },
    async getObjectStream(key) {
      const out = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: key })
      );
      return out.Body;
    },
    async getAbsolutePath() {
      return null;
    },
    async exists(key) {
      const head = await this.headObject(key);
      return Boolean(head.exists);
    },
    async getSignedDownloadUrl(key, expiresInSeconds = 900) {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      return getSignedUrl(client, command, {
        expiresIn: Math.min(Math.max(expiresInSeconds, 60), 900),
      });
    },
    async deleteObject(key) {
      await client.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: key })
      );
    },
  };
}

export function sha256Buffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
