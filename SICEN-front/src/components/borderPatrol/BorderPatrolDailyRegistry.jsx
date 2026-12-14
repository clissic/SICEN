import { useEffect, useMemo, useState } from "react";
import { PATROL_AREA_OPTIONS } from "../../constants/borderPatrolFulfillment.js";
import { BorderPatrolMonthNav } from "./BorderPatrolMonthNav.jsx";
import { PatrolPeriodSummary } from "./PatrolPeriodSummary.jsx";
import {
  WEEKDAY_HEADERS,
  formatDisplay,
  isoDate,
  monthCells,
  monthLabel,
  weekdayLong,
} from "./borderPatrolCalendarUtils.js";

function emptyByArea() {
  return {
    total: 0,
    byArea: Object.fromEntries(PATROL_AREA_OPTIONS.map((opt) => [opt.id, 0])),
  };
}

function addByArea(bucket, area, amount) {
  const n = Number(amount) || 0;
  if (n <= 0) return;
  bucket.total += n;
  if (Object.prototype.hasOwnProperty.call(bucket.byArea, area)) {
    bucket.byArea[area] += n;
  }
}

export function buildDailyRegistry(patrols) {
  const summary = {
    personnel: 0,
    breakdowns: 0,
    distanceNm: 0,
    distanceKm: 0,
    zones: {
      merchant: emptyByArea(),
      sports: emptyByArea(),
      fishing: emptyByArea(),
      registered: emptyByArea(),
      identified: emptyByArea(),
    },
    fulfilledCount: 0,
    missedCount: 0,
    plannedCount: 0,
  };

  for (const patrol of patrols || []) {
    if (patrol?.status === "missed") {
      summary.missedCount += 1;
      continue;
    }
    if (patrol?.status === "planned") {
      summary.plannedCount += 1;
      continue;
    }
    if (patrol?.status !== "fulfilled") continue;
    summary.fulfilledCount += 1;
    const f = patrol.fulfillment;
    if (!f) continue;
    summary.personnel += Number(f.personnel) || 0;
    summary.breakdowns += Number(f.breakdowns) || 0;
    if (patrol.kind === "fluvial") {
      summary.distanceNm += Number(f.distanceNm) || 0;
    } else if (patrol.kind === "terrestre") {
      summary.distanceKm += Number(f.distanceKm) || 0;
    }
    const area = String(patrol.area || f.area || "").toLowerCase();
    addByArea(summary.zones.merchant, area, f.controlledCraft?.merchant);
    addByArea(summary.zones.sports, area, f.controlledCraft?.sports);
    addByArea(summary.zones.fishing, area, f.controlledCraft?.fishing);
    addByArea(summary.zones.registered, area, f.registeredCraft);
    addByArea(summary.zones.identified, area, f.identifiedPersons);
  }

  return summary;
}

const DAY_STATUS_MARKS = [
  { id: "fulfilled", label: "Cumplidas", field: "fulfilledCount", tone: "empre-patrol-state--fulfilled" },
  { id: "missed", label: "No cumplidas", field: "missedCount", tone: "empre-patrol-state--missed" },
  { id: "planned", label: "Pendientes", field: "plannedCount", tone: "empre-patrol-state--planned" },
];

function dayStatusPhrase(summary) {
  const fulfilled = summary.fulfilledCount;
  const missed = summary.missedCount;
  const planned = summary.plannedCount;
  return `${fulfilled} cumplida${fulfilled === 1 ? "" : "s"}, ${missed} no cumplida${missed === 1 ? "" : "s"}, ${planned} pendiente${planned === 1 ? "" : "s"}`;
}

/**
 * Registro diario EMPRE: calendario del mes + totales del día elegido.
 */
export function BorderPatrolDailyRegistry({
  year,
  month,
  onShift,
  onJump,
  patrols,
  loading,
}) {
  const today = new Date();
  const todayIso = isoDate(
    today.getFullYear(),
    today.getMonth() + 1,
    today.getDate()
  );
  const [selectedDate, setSelectedDate] = useState(() =>
    year === today.getFullYear() && month === today.getMonth() + 1
      ? todayIso
      : isoDate(year, month, 1)
  );

  useEffect(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    setSelectedDate((prev) => {
      if (String(prev).startsWith(prefix)) return prev;
      if (year === today.getFullYear() && month === today.getMonth() + 1) {
        return todayIso;
      }
      return isoDate(year, month, 1);
    });
  }, [year, month, todayIso]);

  const cells = useMemo(() => monthCells(year, month), [year, month]);

  const byDate = useMemo(() => {
    const map = new Map();
    for (const p of patrols || []) {
      if (!p?.date) continue;
      const list = map.get(p.date) || [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [patrols]);

  const dayPatrols = byDate.get(selectedDate) || [];
  const summary = useMemo(
    () => buildDailyRegistry(dayPatrols),
    [dayPatrols]
  );
  const assignedCount =
    summary.fulfilledCount + summary.missedCount + summary.plannedCount;

  return (
    <section aria-label="Registro diario">
      <BorderPatrolMonthNav
        year={year}
        month={month}
        onShift={onShift}
        onJump={onJump}
      />

      {loading ? (
        <p className="text-muted small">Cargando registro…</p>
      ) : (
        <>
          <div className="empre-patrol-cal empre-patrol-cal--head" aria-hidden>
            {WEEKDAY_HEADERS.map((label) => (
              <div key={label} className="empre-patrol-cal__weekday">
                {label}
              </div>
            ))}
          </div>
          <div className="empre-patrol-cal empre-daily-cal">
            {cells.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="empre-patrol-day is-empty"
                  />
                );
              }
              const iso = isoDate(year, month, day);
              const list = byDate.get(iso) || [];
              const daySummary = buildDailyRegistry(list);
              const selected = selectedDate === iso;
              const past = iso < todayIso;
              const todayCell = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  className={`empre-patrol-day empre-daily-day${past ? " is-past" : ""}${todayCell ? " is-today" : ""}${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  aria-label={`${weekdayLong(iso)} ${formatDisplay(iso)}${todayCell ? ", hoy" : ""}. ${dayStatusPhrase(daySummary)}`}
                  onClick={() => setSelectedDate(iso)}
                >
                  <div className="empre-patrol-day__head">
                    <span className="empre-patrol-day__name">
                      {weekdayLong(iso)}
                    </span>
                    <span className="empre-patrol-day__date">{day}</span>
                  </div>
                  <div className="empre-daily-day__body">
                    {DAY_STATUS_MARKS.map((mark) => {
                      const total = daySummary[mark.field];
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
            <div className="empre-daily-detail__head mb-3">
              <h4 className="h5 mb-1">
                {weekdayLong(selectedDate)} · {formatDisplay(selectedDate)}
              </h4>
              <p className="text-muted small mb-0">
                {monthLabel(year, month)} · {assignedCount} patrulla
                {assignedCount === 1 ? "" : "s"} asignada
                {assignedCount === 1 ? "" : "s"}
              </p>
            </div>

            <PatrolPeriodSummary
              summary={summary}
              emptyMessage="No hay patrullas cumplidas este día. El personal, las distancias y los controles se suman solo con esas."
            />
          </div>
        </>
      )}
    </section>
  );
}
