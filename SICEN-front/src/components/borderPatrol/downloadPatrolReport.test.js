import { describe, expect, it } from "vitest";
import { buildPatrolReport } from "./borderPatrolReport.js";
import { buildReportDocumentModel, reportFileName, reportRowText } from "./borderPatrolReportText.js";
import { patrolReportDocxBlob } from "./downloadPatrolReport.js";

function tinyPng() {
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

describe("reporte docx", () => {
  const units = new Map([["PRENA", { highCommand: "PRENA" }]]);
  const report = buildPatrolReport(
    [
      {
        status: "fulfilled",
        date: "2026-07-02",
        unitAcronym: "PRENA",
        kind: "terrestre",
        fulfillment: {
          vehicle: "S-1",
          breakdowns: 4,
          personnel: 10,
          identifiedPersons: 70,
          registeredCraft: 11,
          controlledCraft: { sports: 8, merchant: 6, fishing: 4 },
          distanceKm: 30,
          fuel: { type: "gasoil-comun", liters: 100 },
        },
      },
      { status: "missed", date: "2026-07-03", unitAcronym: "PRENA", kind: "terrestre" },
    ],
    2026,
    7,
    units
  );

  it("arma el texto del informe y el nombre del archivo", () => {
    const model = buildReportDocumentModel(report, { year: 2026, monthName: "Julio" });
    const eficacia = model.sections.find((section) => section.title === "Eficacia");
    expect(model.title).toBe("Informe de Julio 2026");
    expect(reportRowText(eficacia.rows[0])).toBe("50 % (1 cumplida de 2 asignadas)");
    expect(reportFileName("Julio", 2026)).toBe("reporte-julio-2026.docx");
  });

  it("genera un docx con el título y la gráfica", async () => {
    const model = buildReportDocumentModel(report, { year: 2026, monthName: "Julio" });
    const blob = await patrolReportDocxBlob(model, [
      { title: "Averías mensuales", data: tinyPng(), width: 1, height: 1 },
    ]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const xml = new TextDecoder().decode(bytes);
    expect(xml).toContain("word/document.xml");
    expect(xml).toContain("word/media/");
    expect(xml).toContain(".png");
  });
});