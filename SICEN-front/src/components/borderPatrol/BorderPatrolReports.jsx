import { useMemo, useRef, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import { useBootstrapTheme } from "../ThemeToggle.jsx";
import {
  formatReportNumber,
  reportBarOptions,
  reportBarValuePlugin,
  reportChartPalette,
  reportLineOptions,
  reportToneColor,
} from "../../constants/reportChartTheme.js";
import { MONTH_OPTIONS } from "./borderPatrolCalendarUtils.js";
import { BorderPatrolYearMonthNav } from "./BorderPatrolYearMonthNav.jsx";
import { buildPatrolReport } from "./borderPatrolReport.js";
import { buildReportDocumentModel, reportFileName } from "./borderPatrolReportText.js";
import { chartsFromRoot, downloadBlob, patrolReportDocxBlob } from "./downloadPatrolReport.js";

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend);

const SHORT_MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function ReportValue({ row }) {
  return (
    <>
      {row.main}
      {row.note ? <span className="empre-report-compare"> ({row.note})</span> : null}
      {row.extra ? <span className="empre-report-compare">{`; ${row.extra}`}</span> : null}
    </>
  );
}

function PairChart({ title, items, wide = false, isDark }) {
  const palette = reportChartPalette(isDark);
  const data = useMemo(
    () => ({
      labels: items.map((item) => item.label),
      datasets: [
        {
          data: items.map((item) => item.value),
          backgroundColor: items.map((item) => reportToneColor(reportChartPalette(isDark), item.tone)),
          borderWidth: 0,
          borderRadius: 6,
        },
      ],
    }),
    [items, isDark]
  );
  const options = useMemo(() => reportBarOptions(isDark, (value) => formatReportNumber(value)), [isDark]);
  const plugins = useMemo(() => [reportBarValuePlugin(palette.label)], [palette.label]);

  return (
    <figure className={`empre-report-card${wide ? " empre-report-card--wide" : ""}`}>
      <figcaption className="empre-report-card__title">{title}</figcaption>
      <div className="empre-report-canvas">
        <Bar data={data} options={options} plugins={plugins} aria-label={title} />
      </div>
    </figure>
  );
}

function YearBars({ title, values, selectedMonth, tone, isDark }) {
  const palette = reportChartPalette(isDark);
  const fill = reportToneColor(palette, tone);
  const solid = solidTone(palette, tone);
  const data = useMemo(
    () => ({
      labels: SHORT_MONTHS,
      datasets: [
        {
          data: values,
          backgroundColor: values.map((_, index) => (index + 1 === selectedMonth ? solid : fill)),
          borderWidth: 0,
          borderRadius: 6,
        },
      ],
    }),
    [values, selectedMonth, solid, fill]
  );
  const options = useMemo(() => reportBarOptions(isDark, (value) => formatReportNumber(value)), [isDark]);
  const plugins = useMemo(() => [reportBarValuePlugin(palette.label)], [palette.label]);

  return (
    <figure className="empre-report-card empre-report-card--wide">
      <figcaption className="empre-report-card__title">{title}</figcaption>
      <div className="empre-report-canvas">
        <Bar data={data} options={options} plugins={plugins} aria-label={title} />
      </div>
    </figure>
  );
}

function solidTone(palette, tone) {
  if (tone === "green") return palette.greenSolid;
  if (tone === "orange") return palette.orangeSolid;
  return palette.blueSolid;
}

function SeriesChart({ title, series, isDark, formatValue, axisSuffix = "", dualAxis = false }) {
  const data = useMemo(
    () => ({
      labels: SHORT_MONTHS,
      datasets: series.map((item, index) => ({
        label: item.label,
        data: item.values,
        borderColor: reportToneColor(reportChartPalette(isDark), item.tone),
        backgroundColor: reportToneColor(reportChartPalette(isDark), item.tone),
        yAxisID: dualAxis && index === 1 ? "y1" : "y",
        spanGaps: false,
        tension: 0.25,
        borderWidth: 2.5,
        pointRadius: 3.5,
        pointHoverRadius: 5,
      })),
    }),
    [series, isDark, dualAxis]
  );
  const options = useMemo(
    () => reportLineOptions(isDark, formatValue, { dualAxis, axisSuffix }),
    [isDark, formatValue, dualAxis, axisSuffix]
  );

  return (
    <figure className="empre-report-card empre-report-card--wide">
      <figcaption className="empre-report-card__title">{title}</figcaption>
      <div className="empre-report-canvas">
        <Line data={data} options={options} aria-label={title} />
      </div>
    </figure>
  );
}

function ReportTable({ title, rows }) {
  return (
    <section className="empre-report-block">
      <h3>{title}</h3>
      <div className="table-responsive">
        <table className="table table-sm table-bordered mb-0">
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                <td>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function BorderPatrolReports({
  year,
  month,
  onYearChange,
  onMonthChange,
  patrols,
  loading,
  unitNames,
}) {
  const report = useMemo(
    () => buildPatrolReport(patrols, year, month, unitNames),
    [patrols, year, month, unitNames]
  );
  const isDark = useBootstrapTheme() === "dark";
  const monthName = MONTH_OPTIONS[month - 1];
  const documentModel = useMemo(
    () => buildReportDocumentModel(report, { year, monthName }),
    [report, year, monthName]
  );
  const chartsRef = useRef(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const current = report.current;
  const previous = report.previous;
  const breakdownDelta = current.breakdowns - previous.breakdowns;
  const identifiedDelta = current.identified - previous.identified;

  async function exportReport() {
    setExporting(true);
    setExportError("");
    try {
      const images = chartsFromRoot(chartsRef.current);
      const blob = await patrolReportDocxBlob(documentModel, images);
      downloadBlob(blob, reportFileName(monthName, year));
    } catch {
      setExportError("No se pudo exportar el reporte.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <BorderPatrolYearMonthNav
        year={year}
        month={month}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        titleId="empre-report-year"
      />
      <p className="empre-week-note mb-3">{documentModel.scope}</p>
      {loading ? (
        <p className="text-secondary mb-0">Cargando reporte…</p>
      ) : (
        <>
          <h2 className="h5 mb-1">{documentModel.title}</h2>
          <p className="empre-week-note mb-2">{documentModel.intro}</p>

          {documentModel.sections.map((section) => (
            <ReportTable
              key={section.title}
              title={section.title}
              rows={section.rows.map((row) => ({
                label: row.label,
                value: <ReportValue row={row} />,
              }))}
            />
          ))}
          <p className="empre-week-note mt-3 mb-4">{documentModel.footnote}</p>

          <div className="empre-report-grid" ref={chartsRef}>
            <PairChart
              title="Averías mensuales"
              isDark={isDark}
              items={[
                { label: "Total del mes", value: current.breakdowns, tone: "blue" },
                { label: "Diferencia", value: breakdownDelta, tone: "orange" },
              ]}
            />
            <PairChart
              title="Personas identificadas"
              isDark={isDark}
              items={[
                { label: "Total del mes", value: current.identified, tone: "blue" },
                { label: "Diferencia", value: identifiedDelta, tone: "orange" },
              ]}
            />
            <PairChart
              title="Controladas y registradas"
              wide
              isDark={isDark}
              items={[
                { label: "Controladas", value: current.controlled, tone: "blue" },
                { label: "Registradas", value: current.registered, tone: "orange" },
              ]}
            />
            <YearBars
              title={`Vehículos disponibles en ${year}`}
              values={report.series.map((row) => row.vehicles)}
              selectedMonth={month}
              tone="blue"
              isDark={isDark}
            />
            <YearBars
              title={`Embarcaciones disponibles en ${year}`}
              values={report.series.map((row) => row.boats)}
              selectedMonth={month}
              tone="green"
              isDark={isDark}
            />
            <SeriesChart
              title="Evolución del combustible"
              isDark={isDark}
              axisSuffix="%"
              formatValue={(value) => `${formatReportNumber(value)} %`}
              series={[
                {
                  label: "Variación de litros respecto del mes anterior",
                  tone: "blue",
                  values: report.fuelChange,
                },
              ]}
            />
            <SeriesChart
              title="Millas y kilómetros patrullados"
              isDark={isDark}
              dualAxis
              formatValue={(value) => formatReportNumber(value)}
              series={[
                { label: "Millas náuticas", tone: "blue", values: report.series.map((row) => row.distanceNm) },
                { label: "Kilómetros", tone: "orange", values: report.series.map((row) => row.distanceKm) },
              ]}
            />
          </div>
          <div className="d-flex justify-content-end mt-3">
            <button
              type="button"
              className="btn btn-primary empre-report-export"
              disabled={exporting}
              onClick={exportReport}
            >
              <span className="material-symbols-outlined" aria-hidden>
                download
              </span>
              {exporting ? "Exportando…" : "Exportar reporte"}
            </button>
          </div>
          {exportError ? <p className="text-danger small text-end mt-2 mb-0">{exportError}</p> : null}
        </>
      )}
    </div>
  );
}
