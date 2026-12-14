const FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const numberFormat = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 1 });

export function formatReportNumber(value) {
  return numberFormat.format(Number(value) || 0);
}

export function reportChartPalette(isDark) {
  return {
    blue: isDark ? "rgba(110, 168, 254, 0.92)" : "rgba(13, 110, 253, 0.82)",
    blueSolid: isDark ? "#9ec5fe" : "#0d6efd",
    orange: isDark ? "rgba(255, 183, 122, 0.92)" : "rgba(253, 126, 20, 0.82)",
    orangeSolid: isDark ? "#ffc48a" : "#fd7e14",
    green: isDark ? "rgba(117, 216, 164, 0.92)" : "rgba(25, 135, 84, 0.82)",
    greenSolid: isDark ? "#8ee0b8" : "#198754",
    tick: isDark ? "#adb5bd" : "#495057",
    label: isDark ? "#e9ecef" : "#212529",
    grid: isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.06)",
    tooltipBg: isDark ? "rgba(248, 249, 250, 0.96)" : "rgba(33, 37, 41, 0.92)",
    tooltipText: isDark ? "#212529" : "#fff",
  };
}

export function reportToneColor(palette, tone) {
  if (tone === "blue") return palette.blue;
  if (tone === "orange") return palette.orange;
  if (tone === "green") return palette.green;
  return palette.blue;
}

function motionDuration() {
  if (typeof window === "undefined" || !window.matchMedia) return 450;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  return 450;
}

function axisTicks(palette, formatTick) {
  return {
    color: palette.tick,
    font: { size: 11, family: FONT },
    callback: (value) => formatTick(value),
  };
}

function tooltipPlugin(palette, formatValue) {
  return {
    backgroundColor: palette.tooltipBg,
    titleColor: palette.tooltipText,
    bodyColor: palette.tooltipText,
    borderWidth: 0,
    titleFont: { size: 12, family: FONT },
    bodyFont: { size: 13, family: FONT },
    padding: 10,
    cornerRadius: 6,
    callbacks: {
      label: (ctx) => {
        const raw = ctx.dataset.data[ctx.dataIndex];
        if (raw == null || !Number.isFinite(Number(raw))) return " Sin dato";
        const name = ctx.dataset.label ? `${ctx.dataset.label}: ` : "";
        return ` ${name}${formatValue(raw)}`;
      },
    },
  };
}

export function reportBarValuePlugin(color) {
  return {
    id: "reportBarValues",
    afterDatasetsDraw(chart) {
      const manyBars = chart.data.labels.length > 6;
      if (manyBars && chart.width < 640) return;
      const { ctx } = chart;
      ctx.save();
      ctx.fillStyle = color;
      ctx.font = `600 11px ${FONT}`;
      ctx.textAlign = "center";
      chart.data.datasets.forEach((dataset, datasetIndex) => {
        const meta = chart.getDatasetMeta(datasetIndex);
        if (meta.hidden) return;
        meta.data.forEach((bar, index) => {
          const value = dataset.data[index];
          if (value == null || !Number.isFinite(Number(value))) return;
          const text = formatReportNumber(value);
          const top = Math.min(bar.y, bar.base);
          const bottom = Math.max(bar.y, bar.base);
          if (Number(value) < 0) {
            ctx.textBaseline = "top";
            ctx.fillText(text, bar.x, bottom + 4);
          } else {
            ctx.textBaseline = "bottom";
            ctx.fillText(text, bar.x, top - 4);
          }
        });
      });
      ctx.restore();
    },
  };
}

export function reportBarOptions(isDark, formatValue) {
  const palette = reportChartPalette(isDark);
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: motionDuration() },
    layout: { padding: { top: 18, bottom: 16 } },
    plugins: {
      legend: { display: false },
      tooltip: tooltipPlugin(palette, formatValue),
    },
    scales: {
      x: {
        ticks: { color: palette.tick, font: { size: 11, family: FONT }, maxRotation: 0 },
        grid: { display: false },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        ticks: axisTicks(palette, (value) => formatReportNumber(value)),
        grid: { color: palette.grid },
        border: { display: false },
      },
    },
  };
}

export function reportLineOptions(isDark, formatValue, { dualAxis = false, axisSuffix = "" } = {}) {
  const palette = reportChartPalette(isDark);
  const tickFormat = (value) => {
    const text = formatReportNumber(value);
    return axisSuffix ? `${text} ${axisSuffix}` : text;
  };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: motionDuration() },
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: {
        display: true,
        position: "bottom",
        labels: {
          color: palette.label,
          boxWidth: 12,
          boxHeight: 12,
          font: { size: 12, family: FONT },
        },
      },
      tooltip: tooltipPlugin(palette, formatValue),
    },
    scales: {
      x: {
        ticks: { color: palette.tick, font: { size: 11, family: FONT }, maxRotation: 0 },
        grid: { display: false },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        position: "left",
        title: dualAxis
          ? { display: true, text: "Millas", color: palette.tick, font: { size: 11, family: FONT } }
          : { display: false },
        ticks: axisTicks(palette, tickFormat),
        grid: { color: palette.grid },
        border: { display: false },
      },
      ...(dualAxis
        ? {
            y1: {
              beginAtZero: true,
              position: "right",
              title: {
                display: true,
                text: "Kilómetros",
                color: palette.tick,
                font: { size: 11, family: FONT },
              },
              ticks: axisTicks(palette, (value) => formatReportNumber(value)),
              grid: { drawOnChartArea: false },
              border: { display: false },
            },
          }
        : {}),
    },
  };
}
