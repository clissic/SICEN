import { describe, expect, it } from "vitest";
import { isArmadaMilUyEmail } from "./accountCreation.js";

describe("isArmadaMilUyEmail", () => {
  it("acepta el dominio armada.mil.uy", () => {
    expect(isArmadaMilUyEmail("  Oficial@Armada.mil.uy ")).toBe(true);
  });

  it("rechaza otro dominio", () => {
    expect(isArmadaMilUyEmail("oficial@gmail.com")).toBe(false);
    expect(isArmadaMilUyEmail("oficial@armada.mil.uy.evil.com")).toBe(false);
    expect(isArmadaMilUyEmail("armada.mil.uy")).toBe(false);
  });
});
