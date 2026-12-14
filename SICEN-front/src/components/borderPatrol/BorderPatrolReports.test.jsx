import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BorderPatrolReports } from "./BorderPatrolReports.jsx";

vi.mock("react-chartjs-2", () => ({
  Bar: () => null,
  Line: () => null,
}));

describe("BorderPatrolReports", () => {
  it("muestra las gráficas y el informe del mes elegido", () => {
    const units = new Map([["PRENA", { highCommand: "PRENA" }]]);
    const { container } = render(
      <BorderPatrolReports
        year={2026}
        month={7}
        onYearChange={() => {}}
        onMonthChange={() => {}}
        loading={false}
        unitNames={units}
        patrols={[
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
              distanceNm: 0,
              fuel: { type: "gasoil-comun", liters: 100 },
            },
          },
          {
            status: "missed",
            date: "2026-07-03",
            unitAcronym: "PRENA",
            kind: "terrestre",
          },
          {
            status: "fulfilled",
            date: "2026-06-02",
            unitAcronym: "PRENA",
            kind: "terrestre",
            fulfillment: {
              vehicle: "S-2",
              breakdowns: 7,
              personnel: 6,
              identifiedPersons: 113,
              registeredCraft: 4,
              controlledCraft: { sports: 1, merchant: 0, fishing: 0 },
              distanceKm: 10,
              fuel: { type: "gasoil-comun", liters: 80 },
            },
          },
        ]}
      />
    );

    const text = container.textContent;
    expect(text).toContain("Averías mensuales");
    expect(text).toContain("Vehículos disponibles en 2026");
    expect(text).toContain("Embarcaciones disponibles en 2026");
    expect(text).toContain("Evolución del combustible");
    expect(text).toContain("Millas y kilómetros patrullados");
    expect(text.indexOf("Informe de Julio 2026")).toBeLessThan(text.indexOf("Averías mensuales"));
    expect(text).toContain("50 % (1 cumplida de 2 asignadas)");
    expect(text).toContain("3 menos que el mes anterior");
    expect(text).toContain("No se calculan horas hombre");
    expect(text).toContain("Exportar reporte");
  });
});
