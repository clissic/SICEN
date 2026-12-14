import {
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { reportRowText } from "./borderPatrolReportText.js";

const LABEL_WIDTH = 4200;
const VALUE_WIDTH = 6200;
const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
const IMAGE_WIDTH = 620;

function run(text, options = {}) {
  return new TextRun({
    text: String(text ?? ""),
    font: "Calibri",
    size: options.size || 21,
    bold: Boolean(options.bold),
    italics: Boolean(options.italics),
    color: options.color || "212529",
  });
}

function paragraph(text, options = {}) {
  return new Paragraph({
    spacing: { before: options.before ?? 0, after: options.after ?? 120 },
    children: [run(text, options)],
  });
}

function cell(text, width, bold) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: BORDERS,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [run(text, { bold, size: 20 })] })],
  });
}

function sectionTable(section) {
  return new Table({
    width: { size: LABEL_WIDTH + VALUE_WIDTH, type: WidthType.DXA },
    columnWidths: [LABEL_WIDTH, VALUE_WIDTH],
    rows: section.rows.map(
      (row) =>
        new TableRow({
          cantSplit: true,
          children: [cell(row.label, LABEL_WIDTH, true), cell(reportRowText(row), VALUE_WIDTH, false)],
        })
    ),
  });
}

function chartParagraph(image) {
  const ratio = image.width > 0 ? image.height / image.width : 0.45;
  const height = Math.max(140, Math.min(420, Math.round(IMAGE_WIDTH * ratio)));
  return new Paragraph({
    spacing: { before: 60, after: 240 },
    children: [
      new ImageRun({
        type: "png",
        data: image.data,
        transformation: { width: IMAGE_WIDTH, height },
        altText: { title: image.title, description: image.title, name: image.title },
      }),
    ],
  });
}

export function buildPatrolReportDocument(model, images) {
  const children = [
    paragraph(model.title, { bold: true, size: 32, after: 80 }),
    paragraph(model.scope, { italics: true, size: 18, color: "6C757D", after: 60 }),
    paragraph(model.intro, { italics: true, size: 18, color: "6C757D", after: 200 }),
  ];

  for (const section of model.sections) {
    children.push(paragraph(section.title.toUpperCase(), { bold: true, size: 22, before: 220, after: 80 }));
    children.push(sectionTable(section));
  }

  children.push(paragraph(model.footnote, { italics: true, size: 18, color: "6C757D", before: 220, after: 280 }));
  children.push(paragraph("Gráficas", { bold: true, size: 28, before: 200, after: 120 }));

  for (const image of images || []) {
    children.push(paragraph(image.title, { bold: true, size: 22, before: 180, after: 60 }));
    if (image.data) children.push(chartParagraph(image));
    else children.push(paragraph("No se pudo incluir esta gráfica.", { italics: true, size: 18, color: "6C757D" }));
  }

  return new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 850, bottom: 850, left: 900, right: 900 },
          },
        },
        children,
      },
    ],
  });
}

export async function patrolReportDocxBlob(model, images) {
  return Packer.toBlob(buildPatrolReportDocument(model, images));
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function chartCanvasPng(canvas, background) {
  const copy = document.createElement("canvas");
  copy.width = canvas.width;
  copy.height = canvas.height;
  const context = copy.getContext("2d");
  if (!context) return null;
  context.fillStyle = background && background !== "rgba(0, 0, 0, 0)" ? background : "#ffffff";
  context.fillRect(0, 0, copy.width, copy.height);
  context.drawImage(canvas, 0, 0);
  const base64 = (copy.toDataURL("image/png").split(",")[1] || "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return { data: bytes, width: canvas.width, height: canvas.height };
}

export function chartsFromRoot(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll(".empre-report-card")).map((figure) => {
    const title = figure.querySelector(".empre-report-card__title")?.textContent?.trim() || "Gráfica";
    const canvas = figure.querySelector("canvas");
    if (!canvas) return { title, data: null, width: 0, height: 0 };
    const png = chartCanvasPng(canvas, getComputedStyle(figure).backgroundColor);
    if (!png) return { title, data: null, width: 0, height: 0 };
    return { title, ...png };
  });
}
