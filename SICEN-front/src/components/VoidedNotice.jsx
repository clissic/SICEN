import { formatUtcDateTime } from "../utils/voidReason.js";

export function VoidedNotice({ record, className = "" }) {
  if (!record?.voidedAt) return null;
  return (
    <div
      className={`alert alert-danger py-2 small d-flex align-items-start gap-2 ${className}`.trim()}
      role="status"
    >
      <span className="material-symbols-outlined" aria-hidden>
        block
      </span>
      <div className="min-w-0">
        <div className="fw-semibold">Registro anulado</div>
        <div className="text-break">Motivo: {record.voidReason || "—"}</div>
        <div className="text-break">
          Anulado por {record.voidedBy || "—"} el{" "}
          {formatUtcDateTime(record.voidedAt)}
        </div>
      </div>
    </div>
  );
}
