import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";

const NAVY = "0B2545";
const GOLD = "C4A35A";
const INK = "1F2933";
const MUTED = "5C6B7A";
const CONTENT_WIDTH = 9746;
const FONT = "Calibri";
const LOGO_URL = "/img/Logo-PNN-Blanco.png";
const FILE_NAME = "SICEN-presentacion-diciembre-2026.docx";

const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE };
const GRID = { style: BorderStyle.SINGLE, size: 4, color: "D5DDE5" };
const GRID_BORDERS = { top: GRID, bottom: GRID, left: GRID, right: GRID };

function run(text, options = {}) {
  return new TextRun({
    text: String(text ?? ""),
    font: options.font || FONT,
    size: options.size || 22,
    bold: Boolean(options.bold),
    italics: Boolean(options.italics),
    color: options.color || INK,
  });
}

function paragraph(children, options = {}) {
  return new Paragraph({
    alignment: options.align,
    spacing: { before: options.before ?? 0, after: options.after ?? 140 },
    border: options.border,
    shading: options.shading,
    indent: options.indent,
    children,
  });
}

function coverLine(text, options = {}) {
  return paragraph([run(text, options)], {
    align: AlignmentType.CENTER,
    before: options.before ?? 0,
    after: options.after ?? 80,
  });
}

function textRuns(element, options = {}) {
  const runs = [];
  const push = (text, extra) => {
    const normalized = String(text || "").replace(/\s+/g, " ");
    if (!normalized.trim()) {
      if (normalized.includes(" ") && runs.length > 0) runs.push(run(" ", { ...options, ...extra }));
      return;
    }
    runs.push(run(normalized, { ...options, ...extra }));
  };
  const walk = (node, marks) => {
    if (node.nodeType === Node.TEXT_NODE) {
      push(node.textContent, marks);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName;
    if (tag === "BR") {
      runs.push(new TextRun({ break: 1 }));
      return;
    }
    const next = { ...marks };
    if (tag === "STRONG" || tag === "B") next.bold = true;
    if (tag === "EM" || tag === "I") next.italics = true;
    for (const child of node.childNodes) walk(child, next);
  };
  walk(element, { bold: Boolean(options.bold), italics: Boolean(options.italics) });
  return runs.length ? runs : [run((element.textContent || "").replace(/\s+/g, " ").trim(), options)];
}

function headingSize(tag) {
  if (tag === "H2") return 28;
  if (tag === "H3") return 24;
  return 22;
}

function heading(element) {
  const tag = element.tagName;
  const size = headingSize(tag);
  const before = tag === "H2" ? 360 : 240;
  return paragraph(textRuns(element, { bold: true, size, color: NAVY }), {
    before,
    after: tag === "H2" ? 120 : 80,
    border:
      tag === "H2"
        ? { bottom: { style: BorderStyle.SINGLE, size: 8, color: "D5DDE5", space: 4 } }
        : undefined,
  });
}

function bodyParagraph(element) {
  const note = element.classList.contains("presentacion__note");
  const lead = element.classList.contains("presentacion__lead");
  return paragraph(textRuns(element, { size: lead ? 24 : 22, italics: note }), {
    before: note ? 80 : 0,
    after: lead ? 200 : 140,
    border: note
      ? { left: { style: BorderStyle.SINGLE, size: 16, color: NAVY, space: 10 } }
      : undefined,
    shading: note ? { type: ShadingType.CLEAR, fill: "F4F7FB" } : undefined,
  });
}

function listBlock(element) {
  const ordered = element.tagName === "OL";
  return Array.from(element.children)
    .filter((child) => child.tagName === "LI")
    .map((item, index) => {
      const marker = ordered ? `${index + 1}.` : "•";
      return paragraph(
        [run(`${marker}  `, { bold: ordered, color: NAVY }), ...textRuns(item)],
        { after: 80, indent: { left: 420, hanging: 360 } }
      );
    });
}

function codeBlock(element) {
  const lines = (element.textContent || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return [];
  return lines.map((line, index) =>
    paragraph([run(line, { font: "Consolas", size: 18, color: NAVY })], {
      before: index === 0 ? 60 : 0,
      after: index === lines.length - 1 ? 160 : 0,
      shading: { type: ShadingType.CLEAR, fill: "F4F7FB" },
    })
  );
}

function tableBlock(table) {
  const rows = Array.from(table.querySelectorAll("tr"));
  const columnCount = Math.max(...rows.map((row) => row.children.length), 1);
  const columnWidth = Math.floor(CONTENT_WIDTH / columnCount);
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: Array.from({ length: columnCount }, () => columnWidth),
    rows: rows.map((row, rowIndex) => {
      const header = row.parentElement?.tagName === "THEAD";
      let fill = "FFFFFF";
      if (header) fill = NAVY;
      else if (rowIndex % 2 === 0) fill = "F7F9FB";
      return new TableRow({
        tableHeader: header,
        cantSplit: true,
        children: Array.from(row.children).map((cell) => {
          const label = cell.tagName === "TH";
          return new TableCell({
            width: { size: columnWidth, type: WidthType.DXA },
            borders: GRID_BORDERS,
            shading: { type: ShadingType.CLEAR, fill },
            margins: { top: 60, bottom: 60, left: 90, right: 90 },
            children: [
              paragraph(
                textRuns(cell, {
                  bold: label,
                  size: 20,
                  color: header ? "FFFFFF" : INK,
                }),
                { after: 0 }
              ),
            ],
          });
        }),
      });
    }),
  });
}

function tocBlock(nav) {
  const items = Array.from(nav.querySelectorAll("a")).map((link) =>
    (link.textContent || "").replace(/\s+/g, " ").trim()
  );
  const children = [
    paragraph([run("Contenido", { bold: true, size: 22, color: NAVY })], { after: 80 }),
    ...items.map((item, index) =>
      paragraph([run(`${index + 1}.  ${item}`, { size: 22 })], {
        after: 40,
        indent: { left: 200 },
      })
    ),
  ];
  return children;
}

function blocksFrom(article) {
  const children = [];
  const visit = (element) => {
    if (!element || element.nodeType !== Node.ELEMENT_NODE) return;
    if (element.classList?.contains("presentacion__actions")) return;
    if (element.classList?.contains("presentacion__kicker")) return;
    if (element.tagName === "H1") return;
    if (element.tagName === "P" && element.classList.contains("text-muted")) return;
    const tag = element.tagName;
    if (tag === "H2" || tag === "H3" || tag === "H4") {
      children.push(heading(element));
      return;
    }
    if (tag === "P") {
      children.push(bodyParagraph(element));
      return;
    }
    if (tag === "UL" || tag === "OL") {
      children.push(...listBlock(element));
      return;
    }
    if (tag === "PRE") {
      children.push(...codeBlock(element));
      return;
    }
    if (tag === "TABLE") {
      children.push(tableBlock(element));
      children.push(paragraph([run("")], { after: 80 }));
      return;
    }
    if (tag === "NAV") {
      children.push(...tocBlock(element));
      return;
    }
    for (const child of element.children) visit(child);
  };
  for (const child of article?.children || []) visit(child);
  return children;
}

function cover(logo) {
  const band = [];
  if (logo) {
    band.push(
      paragraph(
        [
          new ImageRun({
            type: "png",
            data: logo,
            transformation: { width: 118, height: 118 },
            altText: {
              title: "Escudo de la Prefectura Nacional Naval",
              description: "Ancla y sol de la Prefectura Nacional Naval",
              name: "Logo PNN",
            },
          }),
        ],
        { align: AlignmentType.CENTER, before: 80, after: 140 }
      )
    );
  }
  band.push(
    coverLine("PREFECTURA NACIONAL NAVAL", {
      bold: true,
      size: 22,
      color: "FFFFFF",
      before: logo ? 40 : 120,
      after: 40,
    }),
    coverLine("REPÚBLICA ORIENTAL DEL URUGUAY", { size: 16, color: "D6DEE8", after: 40 })
  );

  return [
    new Table({
      width: { size: CONTENT_WIDTH, type: WidthType.DXA },
      columnWidths: [CONTENT_WIDTH],
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: CONTENT_WIDTH, type: WidthType.DXA },
              borders: NO_BORDERS,
              shading: { type: ShadingType.CLEAR, fill: NAVY },
              margins: { top: 260, bottom: 220, left: 200, right: 200 },
              children: band,
            }),
          ],
        }),
      ],
    }),
    coverLine("SICEN", { bold: true, size: 56, color: NAVY, before: 560, after: 40 }),
    coverLine("Sistema Centinela", { size: 28, color: "3D4F61", after: 160 }),
    paragraph([], {
      after: 200,
      border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: GOLD, space: 1 } },
    }),
    coverLine("Documento de presentación", { size: 24, color: INK, before: 80, after: 40 }),
    coverLine("al Prefecto Nacional", { italics: true, size: 22, color: MUTED, after: 200 }),
    coverLine("Estado del sistema a diciembre de 2026", { size: 20, color: MUTED, before: 280, after: 40 }),
    coverLine("Montevideo", { size: 20, color: MUTED, before: 360, after: 0 }),
    coverLine("Diciembre de 2026", { bold: true, size: 20, color: NAVY, after: 0 }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function headerBar() {
  return new Header({
    children: [
      paragraph(
        [
          run("PREFECTURA NACIONAL NAVAL", { bold: true, size: 16, color: NAVY }),
          run("   ·   ", { size: 16, color: GOLD }),
          run("SICEN — Sistema Centinela", { size: 16, color: MUTED }),
        ],
        {
          after: 60,
          border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: NAVY, space: 6 } },
        }
      ),
    ],
  });
}

function footerBar() {
  return new Footer({
    children: [
      paragraph(
        [
          run("Presentación  ·  diciembre 2026  ·  ", { size: 16, color: MUTED }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: FONT,
            size: 16,
            bold: true,
            color: NAVY,
          }),
        ],
        {
          align: AlignmentType.RIGHT,
          after: 0,
          border: { top: { style: BorderStyle.SINGLE, size: 6, color: NAVY, space: 8 } },
        }
      ),
    ],
  });
}

export function buildPresentacionDocument(article, logo) {
  return new Document({
    creator: "SICEN",
    title: "SICEN — Sistema Centinela",
    description: "Presentación al Prefecto Nacional. Diciembre de 2026.",
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 900, bottom: 860, left: 1080, right: 1080, header: 500, footer: 500 },
          },
        },
        headers: {
          first: new Header({ children: [new Paragraph("")] }),
          default: headerBar(),
        },
        footers: {
          first: new Footer({
            children: [
              coverLine("Documento de uso institucional", { italics: true, size: 16, color: MUTED, after: 0 }),
            ],
          }),
          default: footerBar(),
        },
        children: [...cover(logo), ...blocksFrom(article)],
      },
    ],
  });
}

async function loadPnnLogo() {
  const response = await fetch(LOGO_URL);
  if (!response.ok) return null;
  return new Uint8Array(await response.arrayBuffer());
}

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPresentacion(article) {
  if (!article) throw new Error("Sin contenido");
  const logo = await loadPnnLogo();
  const blob = await Packer.toBlob(buildPresentacionDocument(article, logo));
  saveBlob(blob, FILE_NAME);
}
