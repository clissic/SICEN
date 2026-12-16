import { describe, expect, it } from "vitest";
import { userMayAccessUnitProcedimiento } from "./unitFiles.service.js";

describe("userMayAccessUnitProcedimiento", () => {
  it("permite misma unidad sin importar mayúsculas", () => {
    expect(
      userMayAccessUnitProcedimiento(
        { unit: "premo" },
        { unitCode: "PREMO" }
      )
    ).toBe(true);
  });

  it("deniega unidad distinta o vacía", () => {
    expect(
      userMayAccessUnitProcedimiento(
        { unit: "EMPRE" },
        { unitCode: "PREMO" }
      )
    ).toBe(false);
    expect(
      userMayAccessUnitProcedimiento({ unit: "" }, { unitCode: "PREMO" })
    ).toBe(false);
    expect(userMayAccessUnitProcedimiento(null, { unitCode: "PREMO" })).toBe(
      false
    );
  });
});
