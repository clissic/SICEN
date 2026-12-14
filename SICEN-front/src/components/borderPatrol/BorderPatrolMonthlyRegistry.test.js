import { describe, expect, it } from "vitest";
import { buildMonthIndicators, countPatrolsByMonth } from "./BorderPatrolMonthlyRegistry.jsx";

describe("countPatrolsByMonth", () => {
  it("suma cumplidas, no cumplidas y pendientes por mes", () => {
    const months = countPatrolsByMonth([
      { status: "fulfilled", date: "2026-06-02" },
      { status: "fulfilled", date: "2026-06-18" },
      { status: "missed", date: "2026-06-09" },
      { status: "planned", date: "2026-06-20" },
      { status: "planned", date: "2026-01-04" },
    ]);

    expect(months[5]).toEqual({ fulfilled: 2, missed: 1, planned: 1 });
    expect(months[0]).toEqual({ fulfilled: 0, missed: 0, planned: 1 });
    expect(months[6]).toEqual({ fulfilled: 0, missed: 0, planned: 0 });
  });

  it("arma los indicadores del mes solo con cumplidas", () => {
    const indicators = buildMonthIndicators(
      [
        {
          status: "fulfilled",
          date: "2026-03-02",
          kind: "terrestre",
          fulfillment: { vehicle: "S-1", incidentCount: 2 },
        },
        {
          status: "fulfilled",
          date: "2026-03-04",
          kind: "terrestre",
          fulfillment: { vehicle: "s-1", incidentCount: 0 },
        },
        {
          status: "fulfilled",
          date: "2026-03-06",
          kind: "fluvial",
          fulfillment: { vehicle: "P-9", incidents: [{ detail: "a" }] },
        },
        {
          status: "fulfilled",
          date: "2026-03-08",
          kind: "fluvial",
          fulfillment: { vehicle: "P-10", incidentCount: 1 },
        },
        {
          status: "planned",
          date: "2026-03-10",
          kind: "terrestre",
          fulfillment: { vehicle: "S-9", incidentCount: 8 },
        },
        {
          status: "fulfilled",
          date: "2026-04-01",
          kind: "fluvial",
          fulfillment: { vehicle: "P-1", incidentCount: 4 },
        },
      ],
      3
    );

    expect(indicators).toEqual({ vehicles: 1, boats: 2, incidents: 4 });
  });
});
