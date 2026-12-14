import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BorderPatrolDailyRegistry, buildDailyRegistry } from "./BorderPatrolDailyRegistry.jsx";

function patrol(status, extra = {}) {
  return { status, date: "2026-11-18", kind: "fluvial", area: "rio-de-la-plata", ...extra };
}

describe("buildDailyRegistry", () => {
  it("cuenta cumplidas, no cumplidas y pendientes del día", () => {
    const summary = buildDailyRegistry([
      patrol("fulfilled", {
        fulfillment: {
          personnel: 8,
          breakdowns: 0,
          distanceNm: 12,
          controlledCraft: { merchant: 1, sports: 0, fishing: 0 },
          registeredCraft: 2,
          identifiedPersons: 4,
        },
      }),
      patrol("fulfilled", {
        kind: "terrestre",
        fulfillment: { personnel: 3, breakdowns: 1, distanceKm: 50 },
      }),
      patrol("missed"),
      patrol("missed"),
      patrol("planned"),
    ]);

    expect(summary.fulfilledCount).toBe(2);
    expect(summary.missedCount).toBe(2);
    expect(summary.plannedCount).toBe(1);
    expect(summary.personnel).toBe(11);
    expect(summary.breakdowns).toBe(1);
    expect(summary.distanceNm).toBe(12);
    expect(summary.distanceKm).toBe(50);
    expect(summary.zones.merchant.total).toBe(1);
    expect(summary.zones.identified.byArea["rio-de-la-plata"]).toBe(4);
  });

  it("no suma personal ni distancias de las que no están cumplidas", () => {
    const summary = buildDailyRegistry([
      patrol("missed", { fulfillment: { personnel: 9, distanceNm: 40 } }),
      patrol("planned", { fulfillment: { personnel: 4, distanceKm: 10 } }),
    ]);

    expect(summary.fulfilledCount).toBe(0);
    expect(summary.missedCount).toBe(1);
    expect(summary.plannedCount).toBe(1);
    expect(summary.personnel).toBe(0);
    expect(summary.distanceNm).toBe(0);
    expect(summary.distanceKm).toBe(0);
  });
});

describe("BorderPatrolDailyRegistry", () => {
  it("en el calendario muestra Cumplidas, No cumplidas y Pendientes con el número", () => {
    render(
      <BorderPatrolDailyRegistry
        year={2026}
        month={11}
        onShift={() => {}}
        onJump={() => {}}
        loading={false}
        patrols={[
          {
            status: "fulfilled",
            date: "2026-11-18",
            kind: "terrestre",
            fulfillment: { personnel: 8, distanceKm: 50 },
          },
          { status: "missed", date: "2026-11-18" },
          { status: "planned", date: "2026-11-18" },
          { status: "planned", date: "2026-11-18" },
        ]}
      />
    );

    const day = screen.getByRole("button", { name: /18\/11\/2026/ });
    expect(day.textContent).toContain("Cumplidas");
    expect(day.textContent).toContain("No cumplidas");
    expect(day.textContent).toContain("Pendientes");
    expect(day.textContent).toContain("1");
    expect(day.textContent).toContain("2");
    expect(day.textContent).not.toMatch(/Sin datos/);
    expect(day.textContent).not.toMatch(/check|close|schedule/);
    const boxIcons = document.querySelectorAll(".empre-daily-status .material-symbols-outlined");
    expect([...boxIcons].map((node) => node.textContent)).toEqual(["check", "close", "schedule"]);
  });
});
