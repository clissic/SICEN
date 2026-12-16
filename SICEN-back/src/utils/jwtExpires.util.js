export function expiresInToMs(value) {
  const raw = String(value || "8h").trim();
  const match = /^(\d+)\s*([smhd])$/i.exec(raw);
  if (!match) {
    return 8 * 60 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (unit === "s") return amount * 1000;
  if (unit === "m") return amount * 60_000;
  if (unit === "h") return amount * 3_600_000;
  if (unit === "d") return amount * 86_400_000;
  return 8 * 60 * 60 * 1000;
}
