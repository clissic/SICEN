import { describe, expect, it } from "vitest";
import { expiresInToMs } from "./jwtExpires.util.js";

describe("expiresInToMs", () => {
  it("parsea unidades habituales de JWT_EXPIRES_IN", () => {
    expect(expiresInToMs("8h")).toBe(8 * 60 * 60 * 1000);
    expect(expiresInToMs("15m")).toBe(15 * 60 * 1000);
    expect(expiresInToMs("30s")).toBe(30_000);
    expect(expiresInToMs("1d")).toBe(24 * 60 * 60 * 1000);
  });

  it("usa 8h si el valor es inválido", () => {
    expect(expiresInToMs("")).toBe(8 * 60 * 60 * 1000);
    expect(expiresInToMs("abc")).toBe(8 * 60 * 60 * 1000);
  });
});
