import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createReadStream } from "node:fs";
import { fingerprintFile } from "../../utils/evidenceHash.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORAGE_ROOT = path.join(__dirname, "..", "..", "..", "storage");

function resolveKeyPath(key) {
  const normalized = String(key || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");
  if (
    !normalized ||
    normalized.includes("..") ||
    path.isAbsolute(normalized)
  ) {
    throw new Error("Key de almacenamiento inválida.");
  }
  const absolute = path.resolve(STORAGE_ROOT, normalized);
  const root = path.resolve(STORAGE_ROOT);
  if (!absolute.startsWith(root + path.sep) && absolute !== root) {
    throw new Error("Key fuera del directorio de storage.");
  }
  return absolute;
}

export function createLocalDriver() {
  return {
    name: "local",
    async putObject({ key, filePath, contentType }) {
      const dest = resolveKeyPath(key);
      await fsp.mkdir(path.dirname(dest), { recursive: true });
      await fsp.copyFile(filePath, dest);
      const { sha256, sizeBytes } = await fingerprintFile(dest);
      return {
        key,
        etag: sha256,
        contentType: contentType || "application/octet-stream",
        contentLength: sizeBytes,
        checksumSHA256: sha256,
        serverSideEncryption: null,
      };
    },
    async headObject(key) {
      const absolute = resolveKeyPath(key);
      const stat = await fsp.stat(absolute);
      const { sha256 } = await fingerprintFile(absolute);
      return {
        key,
        contentLength: stat.size,
        contentType: "application/octet-stream",
        checksumSHA256: sha256,
        exists: true,
      };
    },
    async getObjectStream(key) {
      const absolute = resolveKeyPath(key);
      await fsp.access(absolute);
      return createReadStream(absolute);
    },
    async getAbsolutePath(key) {
      return resolveKeyPath(key);
    },
    async exists(key) {
      try {
        await fsp.access(resolveKeyPath(key));
        return true;
      } catch {
        return false;
      }
    },
    async getSignedDownloadUrl() {
      return null;
    },
    async deleteObject(key) {
      try {
        await fsp.unlink(resolveKeyPath(key));
      } catch {
        /* ignore missing */
      }
    },
  };
}

export function ensureStorageRootSync() {
  try {
    fs.mkdirSync(STORAGE_ROOT, { recursive: true });
  } catch {
    /* ignore */
  }
}
