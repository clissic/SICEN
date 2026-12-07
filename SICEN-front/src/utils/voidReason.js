export const VOID_REASON_MIN_LENGTH = 10;
export const VOID_REASON_MAX_LENGTH = 500;

export function validateVoidReason(value) {
  const reason = String(value ?? "").trim();
  if (reason.length < VOID_REASON_MIN_LENGTH) {
    return `Indicá el motivo de la anulación (mínimo ${VOID_REASON_MIN_LENGTH} caracteres).`;
  }
  if (reason.length > VOID_REASON_MAX_LENGTH) {
    return `El motivo no puede superar los ${VOID_REASON_MAX_LENGTH} caracteres.`;
  }
  return "";
}

export function formatUtcDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  const pad = (n) => String(n).padStart(2, "0");
  const day = `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  return `${day} ${time} UTC`;
}
