import { describe, expect, it } from "vitest";
import { fineDatetimeForUpdate, toFineDatetimeUtc } from "./fineDatetime.js";

describe("toFineDatetimeUtc", () => {
  it("convierte fecha y hora locales (UTC-3) a un Date en UTC", () => {
    expect(toFineDatetimeUtc("2026-02-28", "23:30").toISOString()).toBe(
      "2026-03-01T02:30:00.000Z"
    );
    expect(toFineDatetimeUtc("2026-07-01", "09:05").toISOString()).toBe(
      "2026-07-01T12:05:00.000Z"
    );
  });

  it("devuelve null con formatos inválidos o datos vacíos", () => {
    expect(toFineDatetimeUtc("", "10:00")).toBeNull();
    expect(toFineDatetimeUtc("2026-02-28", "")).toBeNull();
    expect(toFineDatetimeUtc("28/02/2026", "10:00")).toBeNull();
    expect(toFineDatetimeUtc("2026-02-28", "25:00")).toBeNull();
    expect(toFineDatetimeUtc(undefined, undefined)).toBeNull();
  });

  it("rechaza días que no existen en el calendario", () => {
    expect(toFineDatetimeUtc("2026-02-30", "10:00")).toBeNull();
    expect(toFineDatetimeUtc("2026-13-01", "10:00")).toBeNull();
  });
});

describe("fineDatetimeForUpdate", () => {
  const current = { fine_date: "2026-01-10", fine_time: "08:00" };

  it("no toca el campo si el update no cambia fecha ni hora", () => {
    expect(fineDatetimeForUpdate({ fine_article: "3" }, current)).toBeUndefined();
  });

  it("combina el dato nuevo con el que ya estaba guardado", () => {
    expect(
      fineDatetimeForUpdate({ fine_time: "10:30" }, current).toISOString()
    ).toBe("2026-01-10T13:30:00.000Z");
    expect(
      fineDatetimeForUpdate({ fine_date: "2026-01-11" }, current).toISOString()
    ).toBe("2026-01-11T11:00:00.000Z");
  });

  it("usa ambos valores cuando vienen juntos", () => {
    expect(
      fineDatetimeForUpdate(
        { fine_date: "2026-05-05", fine_time: "00:00" },
        null
      ).toISOString()
    ).toBe("2026-05-05T03:00:00.000Z");
  });

  it("devuelve null si el resultado no es una fecha válida", () => {
    expect(fineDatetimeForUpdate({ fine_time: "10:30" }, null)).toBeNull();
  });
});
