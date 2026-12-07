import { useEffect, useState } from "react";
import { ModalPortal, SICEN_MODAL_Z_INDEX } from "./ModalPortal.jsx";
import { ErrorAlert } from "./ErrorAlert.jsx";
import {
  VOID_REASON_MAX_LENGTH,
  validateVoidReason,
} from "../utils/voidReason.js";

export function VoidReasonModal({
  open,
  title = "Anular registro",
  summary = null,
  onClose,
  onConfirm,
  saving = false,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setReason("");
    setError("");
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && !saving) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validateVoidReason(reason);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    try {
      await onConfirm(reason.trim());
    } catch (err) {
      setError(err?.message || "No se pudo anular el registro.");
    }
  }

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="modal fade show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="void-reason-title"
        style={{ background: "rgba(0,0,0,0.45)", zIndex: SICEN_MODAL_Z_INDEX }}
      >
        <div className="modal-dialog">
          <div className="modal-content">
            <form onSubmit={handleSubmit} noValidate>
              <div className="modal-header">
                <h5
                  className="modal-title d-flex align-items-center gap-2"
                  id="void-reason-title"
                >
                  <span className="material-symbols-outlined text-danger" aria-hidden>
                    block
                  </span>
                  {title}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Cerrar"
                  onClick={onClose}
                  disabled={saving}
                />
              </div>
              <div className="modal-body">
                {summary}
                <p className="small text-muted">
                  El registro no se borra: queda anulado con el motivo, tu
                  usuario y la fecha, y sus archivos se conservan.
                </p>
                <ErrorAlert message={error} />
                <label className="form-label" htmlFor="void-reason-input">
                  Motivo de la anulación*
                </label>
                <textarea
                  id="void-reason-input"
                  className="form-control"
                  rows={4}
                  maxLength={VOID_REASON_MAX_LENGTH}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={saving}
                  autoFocus
                />
                <div className="form-text text-end">
                  {reason.length} / {VOID_REASON_MAX_LENGTH}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={onClose}
                  disabled={saving}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-danger d-inline-flex align-items-center gap-2"
                  disabled={saving}
                  aria-busy={saving}
                >
                  {saving ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm"
                        role="status"
                        aria-hidden
                      />
                      <span>Anulando…</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined" aria-hidden>
                        block
                      </span>
                      <span>Anular</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
