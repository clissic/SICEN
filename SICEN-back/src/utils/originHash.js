import { createHash } from "node:crypto";

export function sha256Hex(value) {
  return createHash("sha256")
    .update(typeof value === "string" ? value : String(value ?? ""), "utf8")
    .digest("hex");
}

export function sha256OfJson(value) {
  return sha256Hex(JSON.stringify(value ?? null));
}

export function computeExpireAt(fromDate, ttlDays) {
  const base =
    fromDate instanceof Date && Number.isFinite(fromDate.getTime())
      ? fromDate
      : new Date();
  const days = Number(ttlDays);
  if (!Number.isFinite(days) || days <= 0) return null;
  return new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
}
