export const ACCOUNT_CREATION_SUSPENDED = true;

export const ARMADA_EMAIL_DOMAIN = "armada.mil.uy";

export const ARMADA_EMAIL_REQUIRED_MSG =
  "Solo se pueden crear cuentas con un email @armada.mil.uy.";

export const ACCOUNT_CREATION_SUSPENDED_MSG =
  "La creación de cuentas está momentáneamente suspendida.";

export function isArmadaMilUyEmail(email) {
  const normalized = String(email ?? "").trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at < 1) return false;
  return normalized.slice(at + 1) === ARMADA_EMAIL_DOMAIN;
}
