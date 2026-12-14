import { useEffect, useState } from "react";
import { ModalPortal, SICEN_MODAL_Z_INDEX } from "../ModalPortal.jsx";
import { MONTH_OPTIONS, yearChoices } from "./borderPatrolCalendarUtils.js";

function YearJumpModal({ open, year, titleId, onClose, onApply }) {
  const [draftYear, setDraftYear] = useState(year);

  useEffect(() => {
    if (!open) return;
    setDraftYear(year);
  }, [open, year]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="modal fade show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ background: "rgba(0,0,0,0.45)", zIndex: SICEN_MODAL_Z_INDEX }}
        onClick={onClose}
      >
        <div
          className="modal-dialog modal-dialog-centered"
          onClick={(event) => event.stopPropagation()}
        >
          <form
            className="modal-content"
            onSubmit={(event) => {
              event.preventDefault();
              onApply(Number(draftYear));
            }}
          >
            <div className="modal-header">
              <h5 className="modal-title" id={titleId}>
                Elegir año
              </h5>
              <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
            </div>
            <div className="modal-body">
              <label className="form-label" htmlFor={`${titleId}-select`}>
                Año
              </label>
              <select
                id={`${titleId}-select`}
                className="form-select"
                value={draftYear}
                onChange={(event) => setDraftYear(Number(event.target.value))}
              >
                {yearChoices(draftYear).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-footer empre-patrol-month-actions">
              <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => onApply(new Date().getFullYear())}
              >
                Hoy
              </button>
              <button type="submit" className="btn btn-primary">
                Ir
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}

export function BorderPatrolYearMonthNav({
  year,
  month,
  onYearChange,
  onMonthChange,
  titleId,
  monthContent,
  monthAriaLabel,
}) {
  const [jumpOpen, setJumpOpen] = useState(false);

  return (
    <>
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          aria-label="Año anterior"
          onClick={() => onYearChange(year - 1)}
        >
          <i className="bi bi-chevron-left" aria-hidden />
        </button>
        <button
          type="button"
          className="btn btn-link fw-semibold text-body text-decoration-none p-0"
          onClick={() => setJumpOpen(true)}
        >
          {year}
        </button>
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm"
          aria-label="Año siguiente"
          onClick={() => onYearChange(year + 1)}
        >
          <i className="bi bi-chevron-right" aria-hidden />
        </button>
      </div>

      <div
        className={`empre-week-months mb-3${monthContent ? " empre-week-months--stats" : ""}`}
        role="group"
        aria-label="Mes"
      >
        {MONTH_OPTIONS.map((label, index) => {
          const value = index + 1;
          const active = value === month;
          return (
            <button
              key={label}
              type="button"
              className={`empre-week-month${monthContent ? " empre-week-month--stats" : ""}${active ? " is-selected" : ""}`}
              aria-pressed={active}
              aria-label={monthAriaLabel ? monthAriaLabel(value, label) : label}
              onClick={() => onMonthChange(value)}
            >
              {monthContent ? <span className="empre-week-month__name">{label}</span> : label}
              {monthContent ? monthContent(value) : null}
            </button>
          );
        })}
      </div>

      <YearJumpModal
        open={jumpOpen}
        year={year}
        titleId={titleId}
        onClose={() => setJumpOpen(false)}
        onApply={(nextYear) => {
          onYearChange(nextYear);
          setJumpOpen(false);
        }}
      />
    </>
  );
}
