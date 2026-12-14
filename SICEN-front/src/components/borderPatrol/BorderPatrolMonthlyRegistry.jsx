import { useMemo } from "react";
import { MONTH_OPTIONS } from "./borderPatrolCalendarUtils.js";
import { BorderPatrolYearMonthNav } from "./BorderPatrolYearMonthNav.jsx";

const MONTH_MARKS = [
  { id: "fulfilled", label: "Cumplidas", field: "fulfilled", tone: "empre-patrol-state--fulfilled" },
  { id: "missed", label: "No cumplidas", field: "missed", tone: "empre-patrol-state--missed" },
  { id: "planned", label: "Pendientes", field: "planned", tone: "empre-patrol-state--planned" },
];

function emptyMonthCounts() {
  return { fulfilled: 0, missed: 0, planned: 0 };
}

export function countPatrolsByMonth(patrols) {
  const months = Array.from({ length: 12 }, emptyMonthCounts);
  for (const patrol of patrols || []) {
    const month = Number(String(patrol?.date || "").slice(5, 7));
    if (!Number.isInteger(month) || month < 1 || month > 12) continue;
    const bucket = months[month - 1];
    if (patrol.status === "fulfilled") bucket.fulfilled += 1;
    else if (patrol.status === "missed") bucket.missed += 1;
    else if (patrol.status === "planned") bucket.planned += 1;
  }
  return months;
}

function meansKey(patrol) {
  const plate = String(patrol?.fulfillment?.vehicle || "").trim().toUpperCase();
  if (plate) return plate;
  return `sin-matricula:${patrol?._id || patrol?.id || ""}:${patrol?.date || ""}:${patrol?.number || ""}`;
}

function incidentTotal(fulfillment) {
  const declared = Number(fulfillment?.incidentCount);
  if (Number.isFinite(declared)) return declared;
  return Array.isArray(fulfillment?.incidents) ? fulfillment.incidents.length : 0;
}

export function buildYearIndicators(patrols) {
  const rows = Array.from({ length: 12 }, () => ({
    vehicles: new Set(),
    boats: new Set(),
    incidents: 0,
  }));

  for (const patrol of patrols || []) {
    if (patrol?.status !== "fulfilled" || !patrol.fulfillment) continue;
    const monthIndex = Number(String(patrol.date || "").slice(5, 7)) - 1;
    if (monthIndex < 0 || monthIndex > 11) continue;
    const row = rows[monthIndex];
    const key = meansKey(patrol);
    if (patrol.kind === "terrestre") row.vehicles.add(key);
    else if (patrol.kind === "fluvial") row.boats.add(key);
    row.incidents += incidentTotal(patrol.fulfillment);
  }

  return rows.map((row) => ({
    vehicles: row.vehicles.size,
    boats: row.boats.size,
    incidents: row.incidents,
  }));
}

export function buildMonthIndicators(patrols, month) {
  const rows = buildYearIndicators(patrols);
  return rows[month - 1] || { vehicles: 0, boats: 0, incidents: 0 };
}

function formatCount(value) {
  return (Number(value) || 0).toLocaleString("es-UY");
}

function monthPhrase(label, counts) {
  return `${label}. ${counts.fulfilled} cumplida${counts.fulfilled === 1 ? "" : "s"}, ${counts.missed} no cumplida${counts.missed === 1 ? "" : "s"}, ${counts.planned} pendiente${counts.planned === 1 ? "" : "s"}`;
}

export function BorderPatrolMonthlyRegistry({
  year,
  month,
  onYearChange,
  onMonthChange,
  patrols,
  loading,
}) {
  const byMonth = useMemo(() => countPatrolsByMonth(patrols), [patrols]);
  const yearRows = useMemo(() => buildYearIndicators(patrols), [patrols]);

  return (
    <section aria-label="Registro mensual">
      <BorderPatrolYearMonthNav
        year={year}
        month={month}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        titleId="border-patrol-monthly-year-title"
        monthAriaLabel={(value, label) => monthPhrase(label, byMonth[value - 1])}
        monthContent={(value) => {
          if (loading) return null;
          const counts = byMonth[value - 1];
          return (
            <div className="empre-daily-day__body">
              {MONTH_MARKS.map((mark) => {
                const total = counts[mark.field];
                return (
                  <span
                    key={mark.id}
                    className={`empre-daily-mark ${mark.tone}${total === 0 ? " is-zero" : ""}`}
                  >
                    <span className="empre-daily-mark__n">{total}</span>
                    <span className="empre-daily-mark__label">{mark.label}</span>
                  </span>
                );
              })}
            </div>
          );
        }}
      />
      {loading ? (
        <p className="text-muted small mb-0">Cargando registro…</p>
      ) : (
        <div className="empre-daily-detail">
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle empre-week-sheet empre-month-sheet mb-2">
              <thead>
                <tr>
                  <th scope="col">Mes</th>
                  <th scope="col">Total de vehículos</th>
                  <th scope="col">Total de embarcaciones</th>
                  <th scope="col">Incidentes registrados</th>
                </tr>
              </thead>
              <tbody>
                {yearRows.map((row, index) => {
                  const selected = index + 1 === month;
                  return (
                    <tr key={MONTH_OPTIONS[index]} className={selected ? "is-selected" : undefined}>
                      <th scope="row">{MONTH_OPTIONS[index].toLocaleUpperCase("es-UY")}</th>
                      <td>{formatCount(row.vehicles)}</td>
                      <td>{formatCount(row.boats)}</td>
                      <td>{formatCount(row.incidents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="empre-week-note text-muted mb-0">
            Totales de las patrullas cumplidas de cada mes. Vehículos y embarcaciones
            son medios distintos. Los incidentes son los declarados en el cumplimiento.
          </p>
        </div>
      )}
    </section>
  );
}
