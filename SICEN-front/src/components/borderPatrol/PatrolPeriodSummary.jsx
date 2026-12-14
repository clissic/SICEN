import {
  PATROL_AREA_OPTIONS,
  areaLabel,
} from "../../constants/borderPatrolFulfillment.js";

const ZONE_ROWS = [
  { id: "merchant", label: "Buques mercantes controlados" },
  { id: "sports", label: "Emb. deportivas controladas" },
  { id: "fishing", label: "Pesqueros controlados" },
  { id: "registered", label: "Embarcaciones registradas" },
  { id: "identified", label: "Personas identificadas" },
];

const DAY_STATUS_MARKS = [
  {
    id: "fulfilled",
    icon: "check",
    label: "Cumplidas",
    hint: "Marcadas como cumplidas",
    field: "fulfilledCount",
    tone: "empre-patrol-state--fulfilled",
  },
  {
    id: "missed",
    icon: "close",
    label: "No cumplidas",
    hint: "Marcadas como incumplidas",
    field: "missedCount",
    tone: "empre-patrol-state--missed",
  },
  {
    id: "planned",
    icon: "schedule",
    label: "Pendientes",
    hint: "Siguen planificadas",
    field: "plannedCount",
    tone: "empre-patrol-state--planned",
  },
];

function formatNum(value, decimals = 0) {
  const n = Number(value) || 0;
  return n.toLocaleString("es-UY", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });
}

function StatusIcon({ name, className = "" }) {
  return (
    <span className={`material-symbols-outlined ${className}`.trim()} aria-hidden>
      {name}
    </span>
  );
}

function KpiCard({ label, value, hint, valueClassName = "", icon }) {
  return (
    <div className="empre-daily-kpi">
      <div className="empre-daily-kpi__label">{label}</div>
      <div className={`empre-daily-kpi__value ${valueClassName}`.trim()}>
        {icon ? <StatusIcon name={icon} className="empre-daily-kpi__icon" /> : null}
        {value}
      </div>
      {hint ? <div className="empre-daily-kpi__hint">{hint}</div> : null}
    </div>
  );
}

export function PatrolPeriodSummary({ summary, emptyMessage }) {
  return (
    <>
      <div className="empre-daily-status mb-3">
        {DAY_STATUS_MARKS.map((mark) => (
          <KpiCard
            key={mark.id}
            label={mark.label}
            value={formatNum(summary[mark.field])}
            hint={mark.hint}
            icon={mark.icon}
            valueClassName={mark.tone}
          />
        ))}
      </div>

      {summary.fulfilledCount === 0 ? (
        <p className="text-muted small mb-0">{emptyMessage}</p>
      ) : (
        <>
          <div className="empre-daily-kpis mb-4">
            <KpiCard
              label="Personal en la misión"
              value={formatNum(summary.personnel)}
              hint="Suma del personal afectado"
            />
            <KpiCard label="Averías" value={formatNum(summary.breakdowns)} />
            <KpiCard
              label="Millas náuticas patrulladas"
              value={formatNum(summary.distanceNm, 1)}
              hint="Patrullas fluviales"
            />
            <KpiCard
              label="Kilómetros patrullados"
              value={formatNum(summary.distanceKm, 1)}
              hint="Patrullas terrestres"
            />
          </div>

          <h5 className="h6 mb-2">Controles por zona</h5>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle empre-daily-craft mb-0">
              <colgroup>
                <col className="empre-daily-craft__concept" />
                {PATROL_AREA_OPTIONS.map((opt) => (
                  <col key={opt.id} className="empre-daily-craft__metric" />
                ))}
                <col className="empre-daily-craft__metric" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Concepto</th>
                  {PATROL_AREA_OPTIONS.map((opt) => (
                    <th key={opt.id} scope="col" className="empre-daily-craft__num">
                      {opt.label}
                    </th>
                  ))}
                  <th scope="col" className="empre-daily-craft__num is-total">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {ZONE_ROWS.map((row) => {
                  const data = summary.zones[row.id];
                  return (
                    <tr key={row.id}>
                      <th scope="row">{row.label}</th>
                      {PATROL_AREA_OPTIONS.map((opt) => (
                        <td key={opt.id} className="empre-daily-craft__num">
                          {formatNum(data.byArea[opt.id] || 0)}
                        </td>
                      ))}
                      <td className="empre-daily-craft__num is-total">
                        {formatNum(data.total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-muted small mt-2 mb-0">
            Las zonas usan el área asignada a cada patrulla ({areaLabel("rio-uruguay")},{" "}
            {areaLabel("rio-de-la-plata")} y {areaLabel("oceano-atlantico")}).
          </p>
        </>
      )}
    </>
  );
}
