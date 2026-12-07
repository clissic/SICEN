import { describe, expect, it } from "vitest";
import {
  VOID_REASON_MAX_LENGTH,
  VOID_REASON_MIN_LENGTH,
  formatUtcDateTime,
  validateVoidReason,
} from "./voidReason.js";

describe("validateVoidReason", () => {
  it("acepta un motivo con el largo mínimo", () => {
    expect(validateVoidReason("a".repeat(VOID_REASON_MIN_LENGTH))).toBe("");
  });

  it("rechaza motivos vacíos o demasiado cortos, ignorando espacios", () => {
    expect(validateVoidReason("")).toMatch(/motivo/);
    expect(validateVoidReason(undefined)).toMatch(/motivo/);
    expect(validateVoidReason("   corto   ")).toMatch(/mínimo/);
  });

  it("rechaza motivos demasiado largos", () => {
    expect(validateVoidReason("a".repeat(VOID_REASON_MAX_LENGTH + 1))).toMatch(
      /no puede superar/
    );
  });
});

describe("formatUtcDateTime", () => {
  it("muestra día y hora en UTC sin depender de la zona del navegador", () => {
    expect(formatUtcDateTime("2026-03-01T02:05:00.000Z")).toBe(
      "01/03/2026 02:05 UTC"
    );
  });

  it("devuelve un guion si no hay fecha válida", () => {
    expect(formatUtcDateTime(null)).toBe("—");
    expect(formatUtcDateTime("no-es-fecha")).toBe("—");
  });
});
