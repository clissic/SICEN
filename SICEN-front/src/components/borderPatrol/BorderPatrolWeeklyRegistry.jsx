import { useEffect, useMemo, useState } from "react";
import { buildDailyRegistry } from "./BorderPatrolDailyRegistry.jsx";
import { BorderPatrolYearMonthNav } from "./BorderPatrolYearMonthNav.jsx";
import {
  MONTH_OPTIONS,
  formatDisplay,
  monthMajorityWeeks,
} from "./borderPatrolCalendarUtils.js";

const WEEK_MARKS = [
  { id: "fulfilled", label: "Cumplidas", field: "fulfilledCount", tone: "empre-patrol-state--fulfilled" },
  { id: "missed", label: "No cumplidas", field: "missedCount", tone: "empre-patrol-state--missed" },
  { id: "planned", label: "Pendientes", field: "plannedCount", tone: "empre-patrol-state--planned" },
];

const NAFTA_TYPES = new Set(["nafta-super", "nafta-premium"]);
const GASOIL_TYPES = new Set(["gasoil-comun", "gasoil-especial"]);

const SHEET_COLUMNS = [
  { id: "month", label: "Mes" },
  { id: "week", label: "Semana" },
  { id: "vehicles", label: "Cantidad de vehículos disponibles" },
  { id: "boats", label: "Cantidad de embarcaciones disponibles" },
  { id: "jet", label: "Combustible aeronáutico" },
  { id: "gasoil", label: "Combustible gas oil" },
  { id: "nafta", label: "Combustible nafta" },
  { id: "persons", label: "Personas identificadas" },
  { id: "controlled", label: "Vehículos/embarcaciones controladas" },
  { id: "registered", label: "Vehículos/embarcaciones registradas" },
];

function patrolsInWeek(patrols, week) {
  const days = new Set(week?.days || []);
  return (patrols || []).filter((patrol) => days.has(patrol?.date));
}

function meansKey(patrol) {
  const plate = String(patrol?.fulfillment?.vehicle || "").trim().toUpperCase();
  if (plate) return plate;
  return `sin-matricula:${patrol?._id || patrol?.id || ""}:${patrol?.date || ""}:${patrol?.number || ""}`;
}

function formatSheetNumber(value) {
  const n = Number(value) || 0;
  return n.toLocaleString("es-UY", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
}

export function buildWeeklySheet(weeks, patrols) {
  const rows = [];
  (weeks || []).forEach((week, index) => {
    const fulfilled = patrolsInWeek(patrols, week).filter(
      (patrol) => patrol?.status === "fulfilled" && patrol.fulfillment
    );
    const vehicles = new Set();
    const boats = new Set();
    const row = {
      weekNumber: index + 1,
      vehicles: 0,
      boats: 0,
      jet: 0,
      gasoil: 0,
      nafta: 0,
      persons: 0,
      controlled: 0,
      registered: 0,
    };

    for (const patrol of fulfilled) {
      const key = meansKey(patrol);
      if (patrol.kind === "terrestre") vehicles.add(key);
      else if (patrol.kind === "fluvial") boats.add(key);
      const liters = Number(patrol.fulfillment?.fuel?.liters) || 0;
      const fuelType = String(patrol.fulfillment?.fuel?.type || "");
      if (fuelType === "jet-a1") row.jet += liters;
      else if (GASOIL_TYPES.has(fuelType)) row.gasoil += liters;
      else if (NAFTA_TYPES.has(fuelType)) row.nafta += liters;
      const craft = patrol.fulfillment?.controlledCraft || {};
      row.persons += Number(patrol.fulfillment?.identifiedPersons) || 0;
      row.controlled +=
        (Number(craft.sports) || 0) +
        (Number(craft.merchant) || 0) +
        (Number(craft.fishing) || 0);
      row.registered += Number(patrol.fulfillment?.registeredCraft) || 0;
    }

    row.vehicles = vehicles.size;
    row.boats = boats.size;
    rows.push(row);
  });
  return rows;
}

export function BorderPatrolWeeklyRegistry({
  year,
  month,
  onYearChange,
  onMonthChange,
  patrols,
  loading,
}) {
  const weeks = useMemo(() => monthMajorityWeeks(year, month), [year, month]);
  const sheetRows = useMemo(() => buildWeeklySheet(weeks, patrols), [weeks, patrols]);
  const monthName = (MONTH_OPTIONS[month - 1] || "").toLocaleUpperCase("es-UY");
  const [selectedWeek, setSelectedWeek] = useState(1);

  useEffect(() => {
    setSelectedWeek(1);
  }, [year, month]);

  return (
    <section aria-label="Registro semanal">
      <BorderPatrolYearMonthNav
        year={year}
        month={month}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        titleId="border-patrol-weekly-year-title"
      />

      <p className="empre-week-note text-muted mb-3">
        Cada semana va de lunes a domingo. Entra en {MONTH_OPTIONS[month - 1].toLowerCase()} si la
        mayoría de sus días caen en ese mes.
      </p>

      {loading ? (
        <p className="text-muted small">Cargando registro…</p>
      ) : (
        <>
          <div
            className="empre-week-list mb-2"
            style={{ "--empre-week-cols": weeks.length }}
          >
            {weeks.map((week, index) => {
              const weekNumber = index + 1;
              const selected = weekNumber === selectedWeek;
              const weekSummary = buildDailyRegistry(patrolsInWeek(patrols, week));
              return (
                <button
                  key={week.start}
                  type="button"
                  className={`empre-week-card${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => setSelectedWeek(weekNumber)}
                >
                  <div className="empre-week-card__title">Semana {weekNumber}</div>
                  <div className="empre-week-card__range">
                    {formatDisplay(week.start)} – {formatDisplay(week.end)}
                  </div>
                  <div className="empre-daily-day__body">
                    {WEEK_MARKS.map((mark) => {
                      const total = weekSummary[mark.field];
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
                </button>
              );
            })}
          </div>

          <div className="empre-daily-detail mt-4">
            <div className="table-responsive">
              <table className="table table-sm table-bordered align-middle empre-week-sheet empre-month-sheet mb-2">
                <thead>
                  <tr>
                    {SHEET_COLUMNS.map((column) => (
                      <th key={column.id} scope="col">
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sheetRows.map((row) => (
                    <tr
                      key={row.weekNumber}
                      className={row.weekNumber === selectedWeek ? "is-selected" : undefined}
                    >
                      <th scope="row">{monthName}</th>
                      <td>{row.weekNumber}</td>
                      <td>{formatSheetNumber(row.vehicles)}</td>
                      <td>{formatSheetNumber(row.boats)}</td>
                      <td>{formatSheetNumber(row.jet)}</td>
                      <td>{formatSheetNumber(row.gasoil)}</td>
                      <td>{formatSheetNumber(row.nafta)}</td>
                      <td>{formatSheetNumber(row.persons)}</td>
                      <td>{formatSheetNumber(row.controlled)}</td>
                      <td>{formatSheetNumber(row.registered)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="empre-week-note text-muted mb-0">
              La tabla incluye todas las semanas del mes. Los datos salen de las
              patrullas cumplidas; una semana sin cumplidas queda en cero. Vehículos
              y embarcaciones disponibles son medios distintos. El combustible está
              en litros. Controladas suma deportivas, mercantes y pesqueros.
            </p>
          </div>
        </>
      )}

    </section>
  );
}
