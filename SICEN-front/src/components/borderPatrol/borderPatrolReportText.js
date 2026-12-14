import { formatReportNumber } from "../../constants/reportChartTheme.js";
import { percentChange } from "./borderPatrolReport.js";

const percentFormat = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 1 });

const AGAINST_SAME_MONTH_LAST_YEAR = {
  empty: "sin litros el mismo mes del año anterior",
  same: "igual que el mismo mes del año anterior",
  more: "que el mismo mes del año anterior",
};

function comparePhrase(current, previous) {
  const delta = current - previous;
  if (delta === 0) return "igual que el mes anterior";
  const amount = formatReportNumber(Math.abs(delta));
  if (delta > 0) return `${amount} más que el mes anterior`;
  return `${amount} menos que el mes anterior`;
}

function changePhrase(current, previous, phrases) {
  const change = percentChange(current, previous);
  if (change == null) return phrases.empty;
  if (change === 0) return phrases.same;
  const amount = percentFormat.format(Math.abs(change));
  if (change > 0) return `${amount} % más ${phrases.more}`;
  return `${amount} % menos ${phrases.more}`;
}

function compared(current, previous, suffix = "") {
  return {
    main: `${formatReportNumber(current)}${suffix}`,
    note: comparePhrase(current, previous),
  };
}

function percented(current, previous, suffix, emptyPhrase) {
  return {
    main: `${formatReportNumber(current)}${suffix}`,
    note: changePhrase(current, previous, {
      empty: emptyPhrase,
      same: "igual que el mes anterior",
      more: "que el mes anterior",
    }),
  };
}

function meansRatio(value) {
  if (value == null) return "—";
  return formatReportNumber(value);
}

function countLabel(value, singular, plural) {
  return `${formatReportNumber(value)} ${value === 1 ? singular : plural}`;
}

function executionValue(percent, fulfilled, assigned) {
  if (percent == null) return "Sin patrullas asignadas";
  return `${percentFormat.format(percent)} % (${countLabel(fulfilled, "cumplida", "cumplidas")} de ${countLabel(assigned, "asignada", "asignadas")})`;
}

export function reportRowText(row) {
  const note = row.note ? ` (${row.note})` : "";
  const extra = row.extra ? `; ${row.extra}` : "";
  return `${row.main}${note}${extra}`;
}

export function reportFileName(monthName, year) {
  const slug = String(monthName || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `reporte-${slug || "mes"}-${year}.docx`;
}

export function buildReportDocumentModel(report, { year, monthName }) {
  const current = report.current;
  const previous = report.previous;
  const fuel = percented(current.fuelLiters, previous.fuelLiters, " L", "sin litros el mes anterior");

  return {
    title: `Informe de ${monthName} ${year}`,
    scope:
      "El reporte usa las patrullas cumplidas del mes. Vehículos y embarcaciones son matrículas distintas. Las millas náuticas y los kilómetros no se suman entre sí.",
    intro: "Cada cifra se compara con el mes anterior. En enero, ese mes es diciembre del año previo.",
    footnote:
      "No se calculan horas hombre, el porcentaje sobre un cupo de medios asignados ni el promedio diario de buques: esas cifras no están cargadas en las patrullas.",
    sections: [
      {
        title: "Personal",
        rows: [
          {
            label: "Personal en la misión",
            ...compared(current.personnel, previous.personnel),
          },
        ],
      },
      {
        title: "Medios",
        rows: [
          { label: "Vehículos distintos", ...compared(current.vehicles, previous.vehicles) },
          { label: "Embarcaciones distintas", ...compared(current.boats, previous.boats) },
          { label: "Averías del mes", ...compared(current.breakdowns, previous.breakdowns) },
          {
            label: "Averías por medio",
            main: meansRatio(current.breakdownsPerMeans),
            note: `el mes anterior: ${meansRatio(previous.breakdownsPerMeans)}`,
          },
          {
            label: "Combustible utilizado",
            ...fuel,
            extra: changePhrase(current.fuelLiters, report.lastYear.fuelLiters, AGAINST_SAME_MONTH_LAST_YEAR),
          },
        ],
      },
      {
        title: "Resultados",
        rows: [
          {
            label: "Millas náuticas patrulladas",
            ...percented(current.distanceNm, previous.distanceNm, " MN", "sin millas el mes anterior"),
          },
          {
            label: "Kilómetros patrullados",
            ...percented(current.distanceKm, previous.distanceKm, " km", "sin kilómetros el mes anterior"),
          },
          { label: "Personas identificadas", ...compared(current.identified, previous.identified) },
          {
            label: "Vehículos y embarcaciones controlados",
            ...compared(current.controlled, previous.controlled),
          },
          { label: "Embarcaciones registradas", ...compared(current.registered, previous.registered) },
        ],
      },
      {
        title: "Eficacia",
        rows: [
          {
            label: "Planificación / ejecución PRENA",
            main: executionValue(current.executionPrena, current.fulfilledPrena, current.assignedPrena),
          },
          {
            label: "Planificación / ejecución COMFLO",
            main: executionValue(current.executionComflo, current.fulfilledComflo, current.assignedComflo),
          },
        ],
      },
    ],
  };
}
