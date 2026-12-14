import { describe, expect, it } from "vitest";
import { buildPatrolReport, percentChange } from "./borderPatrolReport.js";

function fulfilled(date, extra) {
  return {
    status: "fulfilled",
    date,
    unitAcronym: extra.unit || "PRENA",
    kind: extra.kind,
    fulfillment: {
      vehicle: extra.vehicle,
      breakdowns: extra.breakdowns || 0,
      personnel: extra.personnel || 0,
      identifiedPersons: extra.identified || 0,
      registeredCraft: extra.registered || 0,
      controlledCraft: extra.controlled || { sports: 0, merchant: 0, fishing: 0 },
      distanceNm: extra.distanceNm || 0,
      distanceKm: extra.distanceKm || 0,
      fuel: { type: "gasoil-comun", liters: extra.liters || 0 },
    },
  };
}

describe("buildPatrolReport", () => {
  const units = new Map([
    ["PRENA", { highCommand: "PRENA" }],
    ["COMFLO", { highCommand: "COMFLO" }],
    ["OTRA", { highCommand: "DIGFA" }],
  ]);

  it("separa medios, distancias y la ejecución por gran mando", () => {
    const report = buildPatrolReport(
      [
        fulfilled("2026-07-02", {
          kind: "terrestre",
          vehicle: "S-1",
          breakdowns: 2,
          personnel: 8,
          identified: 5,
          registered: 1,
          controlled: { sports: 2, merchant: 0, fishing: 1 },
          distanceKm: 40,
          liters: 100,
        }),
        fulfilled("2026-07-03", {
          kind: "terrestre",
          vehicle: "s-1",
          breakdowns: 2,
          personnel: 4,
          distanceKm: 10,
          liters: 50,
          unit: "COMFLO",
        }),
        fulfilled("2026-07-04", {
          kind: "fluvial",
          vehicle: "P-1",
          identified: 3,
          distanceNm: 12,
          liters: 20,
          unit: "COMFLO",
        }),
        { status: "missed", date: "2026-07-05", unitAcronym: "PRENA", kind: "terrestre" },
        { status: "planned", date: "2026-07-06", unitAcronym: "OTRA", kind: "fluvial" },
        fulfilled("2026-06-01", {
          kind: "terrestre",
          vehicle: "S-9",
          breakdowns: 1,
          personnel: 3,
          liters: 80,
        }),
        fulfilled("2025-07-01", {
          kind: "fluvial",
          vehicle: "P-8",
          liters: 40,
        }),
      ],
      2026,
      7,
      units
    );

    expect(report.current.vehicles).toBe(1);
    expect(report.current.boats).toBe(1);
    expect(report.current.breakdowns).toBe(4);
    expect(report.current.personnel).toBe(12);
    expect(report.current.identified).toBe(8);
    expect(report.current.controlled).toBe(3);
    expect(report.current.registered).toBe(1);
    expect(report.current.distanceKm).toBe(50);
    expect(report.current.distanceNm).toBe(12);
    expect(report.current.fuelLiters).toBe(170);
    expect(report.current.executionPrena).toBe(50);
    expect(report.current.executionComflo).toBe(100);
    expect(report.previous.breakdowns).toBe(1);
    expect(report.previous.fuelLiters).toBe(80);
    expect(report.lastYear.fuelLiters).toBe(40);
    expect(report.series[6].vehicles).toBe(1);
    expect(report.fuelChange[6]).toBe(percentChange(170, 80));
  });

  it("en enero compara contra diciembre del año anterior", () => {
    const report = buildPatrolReport(
      [
        fulfilled("2026-01-04", { kind: "fluvial", vehicle: "P-1", liters: 30, breakdowns: 1 }),
        fulfilled("2025-12-20", { kind: "fluvial", vehicle: "P-2", liters: 10, breakdowns: 4 }),
      ],
      2026,
      1,
      units
    );

    expect(report.previous.fuelLiters).toBe(10);
    expect(report.previous.breakdowns).toBe(4);
    expect(report.current.breakdowns).toBe(1);
    expect(report.fuelChange[0]).toBe(200);
  });

  it("en diciembre usa el mismo mes del año anterior como comparación anual", () => {
    const report = buildPatrolReport(
      [
        fulfilled("2026-12-02", { kind: "fluvial", vehicle: "P-1", liters: 20 }),
        fulfilled("2025-12-02", { kind: "fluvial", vehicle: "P-2", liters: 10 }),
        fulfilled("2026-11-02", { kind: "fluvial", vehicle: "P-3", liters: 5 }),
      ],
      2026,
      12,
      units
    );

    expect(report.lastYear.fuelLiters).toBe(10);
    expect(report.previous.fuelLiters).toBe(5);
    expect(report.fuelChange[11]).toBe(300);
  });
});
