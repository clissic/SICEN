import { describe, expect, it, vi } from "vitest";
import {
  VOID_REASON_MAX_LENGTH,
  VOID_REASON_MIN_LENGTH,
  buildVoidUpdate,
  omitServerManagedFields,
  parseVoidReason,
  resolveVoidedMode,
  voidDocument,
  voidedFilter,
} from "./voidRecord.js";

describe("parseVoidReason", () => {
  it("acepta un motivo válido y lo recorta", () => {
    expect(parseVoidReason("   Multa duplicada por error de carga   ")).toEqual({
      reason: "Multa duplicada por error de carga",
    });
  });

  it("rechaza motivos vacíos, cortos o que no son texto", () => {
    expect(parseVoidReason("").error).toBeTruthy();
    expect(parseVoidReason(undefined).error).toBeTruthy();
    expect(parseVoidReason(1234567890).error).toBeTruthy();
    expect(parseVoidReason("a".repeat(VOID_REASON_MIN_LENGTH - 1)).error).toBeTruthy();
    expect(parseVoidReason(" ".repeat(50)).error).toBeTruthy();
  });

  it("acepta el largo mínimo y máximo exactos", () => {
    expect(parseVoidReason("a".repeat(VOID_REASON_MIN_LENGTH)).reason).toBeTruthy();
    expect(parseVoidReason("a".repeat(VOID_REASON_MAX_LENGTH)).reason).toBeTruthy();
  });

  it("rechaza motivos demasiado largos", () => {
    expect(parseVoidReason("a".repeat(VOID_REASON_MAX_LENGTH + 1)).error).toMatch(
      /no puede superar/
    );
  });
});

describe("buildVoidUpdate", () => {
  it("registra motivo, autor y fecha UTC", () => {
    const now = new Date("2026-03-04T05:06:07.000Z");
    expect(
      buildVoidUpdate("Error de carga del registro", { email: "admin@example.com" }, now)
    ).toEqual({
      voidedAt: now,
      voidedBy: "admin@example.com",
      voidReason: "Error de carga del registro",
    });
  });

  it("usa la hora del servidor por defecto", () => {
    const before = Date.now();
    const update = buildVoidUpdate("Error de carga del registro", {
      email: "admin@example.com",
    });
    expect(update.voidedAt.getTime()).toBeGreaterThanOrEqual(before);
  });
});

describe("resolveVoidedMode", () => {
  it("solo admin y superAdmin pueden ver anuladas", () => {
    expect(resolveVoidedMode("only", { role: "admin" })).toBe("only");
    expect(resolveVoidedMode("include", { role: "superAdmin" })).toBe("include");
    expect(resolveVoidedMode("only", { role: "contable" })).toBe("exclude");
    expect(resolveVoidedMode("include", { role: "user" })).toBe("exclude");
    expect(resolveVoidedMode("include", undefined)).toBe("exclude");
  });

  it("ignora valores desconocidos", () => {
    expect(resolveVoidedMode("all", { role: "admin" })).toBe("exclude");
    expect(resolveVoidedMode(undefined, { role: "admin" })).toBe("exclude");
    expect(resolveVoidedMode({ $ne: null }, { role: "admin" })).toBe("exclude");
  });
});

describe("voidedFilter", () => {
  it("excluye anuladas por defecto, incluso registros viejos sin el campo", () => {
    expect(voidedFilter("exclude")).toEqual({ voidedAt: null });
    expect(voidedFilter(undefined)).toEqual({ voidedAt: null });
  });

  it("permite incluir todas o solo las anuladas", () => {
    expect(voidedFilter("include")).toEqual({});
    expect(voidedFilter("only")).toEqual({ voidedAt: { $ne: null } });
  });

  it("devuelve un objeto nuevo en cada llamada", () => {
    const first = voidedFilter("exclude");
    first.extra = true;
    expect(voidedFilter("exclude")).toEqual({ voidedAt: null });
  });
});

describe("voidDocument", () => {
  it("actualiza solo registros no anulados y nunca borra", async () => {
    const Model = {
      findOneAndUpdate: vi.fn().mockResolvedValue({ _id: "1" }),
      deleteOne: vi.fn(),
      findOneAndDelete: vi.fn(),
    };
    const result = await voidDocument(
      Model,
      { fine_number: 7 },
      "Multa cargada por error",
      { email: "admin@example.com" }
    );
    expect(result).toEqual({ _id: "1" });
    const [query, update, options] = Model.findOneAndUpdate.mock.calls[0];
    expect(query).toEqual({ fine_number: 7, voidedAt: null });
    expect(update.$set).toMatchObject({
      voidedBy: "admin@example.com",
      voidReason: "Multa cargada por error",
    });
    expect(update.$set.voidedAt).toBeInstanceOf(Date);
    expect(options).toEqual({ returnDocument: "after" });
    expect(Model.deleteOne).not.toHaveBeenCalled();
    expect(Model.findOneAndDelete).not.toHaveBeenCalled();
  });
});

describe("omitServerManagedFields", () => {
  it("quita campos que solo el servidor puede escribir", () => {
    const clean = omitServerManagedFields({
      fine_article: "12",
      voidedAt: null,
      voidedBy: "x",
      voidReason: "y",
      fine_proves_evidence: [],
      fine_datetime_utc: "2026-01-01",
    });
    expect(clean).toEqual({ fine_article: "12" });
  });

  it("no modifica el objeto original", () => {
    const original = { voidedAt: null, fine_article: "12" };
    omitServerManagedFields(original);
    expect(original).toHaveProperty("voidedAt");
  });
});
