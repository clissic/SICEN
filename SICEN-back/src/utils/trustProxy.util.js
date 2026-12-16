export function parseTrustProxy(raw) {
  if (raw == null) return false;
  const value = String(raw).trim();
  if (!value) return false;

  const lower = value.toLowerCase();
  if (
    lower === "false" ||
    lower === "0" ||
    lower === "no" ||
    lower === "off"
  ) {
    return false;
  }
  if (lower === "true" || lower === "yes" || lower === "on") {
    return true;
  }
  if (/^\d+$/.test(value)) {
    return Number(value);
  }
  if (value.includes(",")) {
    return value
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return value;
}
