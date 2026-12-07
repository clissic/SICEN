import { randomUUID } from "node:crypto";

const SAFE_PURPOSE = /^[a-zA-Z0-9_-]+$/;
const SAFE_USER = /^[a-zA-Z0-9_-]+$/;
const SAFE_EXT = /^[a-z0-9]{1,8}$/;

export function sanitizeStorageSegment(value, fallback = "unknown") {
  const cleaned = String(value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

export function extensionFromNameOrMime(originalName, mimeType, fallback = "bin") {
  const mime = String(mimeType || "").toLowerCase();
  if (mime.includes("svg")) {
    return "svg";
  }
  const name = String(originalName || "");
  const hasDot = name.includes(".");
  const fromName = hasDot
    ? name
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "")
    : "";
  if (fromName === "svg") return "svg";
  if (fromName && SAFE_EXT.test(fromName) && fromName.length <= 5) {
    return fromName;
  }
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "application/pdf") return "pdf";
  return fallback;
}

export function buildObjectKey({
  purpose,
  userId,
  originalName,
  mimeType,
  now = new Date(),
  id = randomUUID(),
}) {
  const mime = String(mimeType || "").toLowerCase();
  if (mime.includes("svg") || String(originalName || "").toLowerCase().endsWith(".svg")) {
    throw new Error("SVG no está permitido.");
  }
  const purposePart = sanitizeStorageSegment(purpose, "misc");
  if (!SAFE_PURPOSE.test(purposePart)) {
    throw new Error("Propósito de almacenamiento inválido.");
  }
  const userPart = sanitizeStorageSegment(userId, "anonymous");
  if (!SAFE_USER.test(userPart)) {
    throw new Error("Identificador de usuario inválido para la key.");
  }
  const ext = extensionFromNameOrMime(originalName, mimeType);
  if (ext === "svg") {
    throw new Error("SVG no está permitido.");
  }
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const leaf = `${id}.${ext}`;
  return {
    key: `${purposePart}/${userPart}/${yyyy}/${mm}/${dd}/${leaf}`,
    leaf,
    purpose: purposePart,
  };
}

export function leafFromObjectKey(key) {
  const parts = String(key || "").split("/").filter(Boolean);
  return parts[parts.length - 1] || "";
}

export function webPathForPurposeLeaf(purpose, leaf) {
  return `/uploads/${purpose}/${leaf}`;
}
