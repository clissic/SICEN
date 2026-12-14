import { describe, expect, it } from "vitest";
import { buildWeeklySheet } from "./BorderPatrolWeeklyRegistry.jsx";

const weeks = [
  { start: "2026-06-01", end: "2026-06-07", days: ["2026-06-01", "2026-06-02"] },
  { start: "2026-06-08", end: "2026-06-14", days: ["2026-06-08"] },
  { start: "2026-06-15", end: "2026-06-21", days: ["2026-06-15"] },
];

function fulfilled(date, kind, extra) {
  return {
    status: "fulfilled",
    date,
    kind,
    fulfillment: {
      vehicle: extra.vehicle,
      identifiedPersons: extra.persons || 0,
      registeredCraft: extra.registered || 0,
      controlledCraft: extra.controlled || { sports: 0, merchant: 0, fishing: 0 },
      fuel: { type: extra.fuel, liters: extra.liters },
    },
  };
}

describe("buildWeeklySheet", () => {
  it("incluye todas las semanas y deja en cero las que no tienen cumplidas", () => {
    const rows = buildWeeklySheet(weeks, [
      fulfilled("2026-06-01", "terrestre", {
        vehicle: "S-10",
        fuel: "nafta-super",
        liters: 10,
        persons: 2,
        registered: 1,
        controlled: { sports: 1, merchant: 0, fishing: 2 },
      }),
      fulfilled("2026-06-02", "terrestre", {
        vehicle: "s-10",
        fuel: "nafta-premium",
        liters: 5.5,
        persons: 1,
      }),
      fulfilled("2026-06-02", "fluvial", {
        vehicle: "P-1",
        fuel: "gasoil-comun",
        liters: 20,
        persons: 0,
        registered: 4,
        controlled: { sports: 0, merchant: 3, fishing: 0 },
      }),
      fulfilled("2026-06-02", "fluvial", {
        vehicle: "P-2",
        fuel: "jet-a1",
        liters: 8,
      }),
      fulfilled("2026-06-02", "fluvial", {
        vehicle: "P-2",
        fuel: "gasoil-especial",
        liters: 1,
      }),
      { status: "planned", date: "2026-06-08", kind: "terrestre", fulfillment: { vehicle: "X", fuel: { type: "jet-a1", liters: 99 } } },
      { status: "missed", date: "2026-06-15", kind: "fluvial" },
    ]);

    expect(rows).toHaveLength(3);
    expect(rows[0].weekNumber).toBe(1);
    expect(rows[0].vehicles).toBe(1);
    expect(rows[0].boats).toBe(2);
    expect(rows[0].nafta).toBe(15.5);
    expect(rows[0].gasoil).toBe(21);
    expect(rows[0].jet).toBe(8);
    expect(rows[0].persons).toBe(3);
    expect(rows[0].controlled).toBe(6);
    expect(rows[0].registered).toBe(5);
    expect(rows[1]).toMatchObject({
      weekNumber: 2,
      vehicles: 0,
      boats: 0,
      jet: 0,
      gasoil: 0,
      nafta: 0,
      persons: 0,
      controlled: 0,
      registered: 0,
    });
    expect(rows[2].weekNumber).toBe(3);
    expect(rows[2].vehicles).toBe(0);
  });
});
