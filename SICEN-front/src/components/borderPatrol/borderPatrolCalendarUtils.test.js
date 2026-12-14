import { describe, expect, it } from "vitest";
import { monthMajorityWeeks } from "./borderPatrolCalendarUtils.js";

describe("monthMajorityWeeks", () => {
  it("deja noviembre 2026 en cuatro semanas de lunes a domingo", () => {
    const weeks = monthMajorityWeeks(2026, 11);
    expect(weeks.map((week) => week.start)).toEqual([
      "2026-11-02",
      "2026-11-09",
      "2026-11-16",
      "2026-11-23",
    ]);
    expect(weeks[0].end).toBe("2026-11-08");
    expect(weeks.every((week) => week.inMonth >= 4)).toBe(true);
  });

  it("incluye en enero 2026 la semana que empieza en diciembre y la que termina en febrero", () => {
    const weeks = monthMajorityWeeks(2026, 1);
    expect(weeks).toHaveLength(5);
    expect(weeks[0].start).toBe("2025-12-29");
    expect(weeks[0].end).toBe("2026-01-04");
    expect(weeks[0].inMonth).toBe(4);
    expect(weeks.at(-1).start).toBe("2026-01-26");
    expect(weeks.at(-1).end).toBe("2026-02-01");
    expect(weeks.at(-1).inMonth).toBe(6);
  });

  it("febrero 2026 no se queda con el domingo 1 porque esa semana es de enero", () => {
    const weeks = monthMajorityWeeks(2026, 2);
    expect(weeks.map((week) => week.start)).toEqual([
      "2026-02-02",
      "2026-02-09",
      "2026-02-16",
      "2026-02-23",
    ]);
    expect(weeks.at(-1).end).toBe("2026-03-01");
    expect(weeks.at(-1).inMonth).toBe(6);
  });
});
