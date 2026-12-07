export const VOID_REASON_MIN_LENGTH = 10;
export const VOID_REASON_MAX_LENGTH = 500;

const VOID_VIEWER_ROLES = new Set(["admin", "superAdmin"]);

export function parseVoidReason(value) {
  const reason = typeof value === "string" ? value.trim() : "";
  if (reason.length < VOID_REASON_MIN_LENGTH) {
    return {
      error: `El motivo de anulación debe tener al menos ${VOID_REASON_MIN_LENGTH} caracteres.`,
    };
  }
  if (reason.length > VOID_REASON_MAX_LENGTH) {
    return {
      error: `El motivo de anulación no puede superar los ${VOID_REASON_MAX_LENGTH} caracteres.`,
    };
  }
  return { reason };
}

export function buildVoidUpdate(reason, user, now = new Date()) {
  return {
    voidedAt: now,
    voidedBy: String(user?.email ?? ""),
    voidReason: reason,
  };
}

export function resolveVoidedMode(value, user) {
  if (!VOID_VIEWER_ROLES.has(user?.role)) return "exclude";
  return value === "include" || value === "only" ? value : "exclude";
}

export function voidedFilter(mode) {
  if (mode === "only") return { voidedAt: { $ne: null } };
  if (mode === "include") return {};
  return { voidedAt: null };
}

export function voidDocument(Model, query, reason, user) {
  return Model.findOneAndUpdate(
    { ...query, voidedAt: null },
    { $set: buildVoidUpdate(reason, user) },
    { returnDocument: "after" }
  );
}

const SERVER_MANAGED_FIELDS = [
  "voidedAt",
  "voidedBy",
  "voidReason",
  "fine_proves_evidence",
  "fine_proves_previous",
  "fine_datetime_utc",
  "inspectionPDFEvidence",
  "inspectionPDFPrevious",
];

export function omitServerManagedFields(update) {
  const clean = { ...update };
  for (const field of SERVER_MANAGED_FIELDS) {
    delete clean[field];
  }
  return clean;
}
