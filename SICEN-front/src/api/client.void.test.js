import { afterEach, describe, expect, it, vi } from "vitest";
import {
  carFineForVoid,
  carFineVoid,
  personalFineVoid,
  shipFineVoid,
  voidVesselInspection,
} from "./client.js";

function stubFetch() {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ ok: true }),
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("cliente API de anulación", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["carFineVoid", carFineVoid, "/api/carFines/void/7"],
    ["shipFineVoid", shipFineVoid, "/api/shipFines/void/7"],
    ["personalFineVoid", personalFineVoid, "/api/personalFines/void/7"],
  ])("%s usa POST con el motivo en el cuerpo", async (_name, fn, url) => {
    const fetchMock = stubFetch();
    await fn(7, "Multa cargada dos veces por error");
    const [calledUrl, options] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe(url);
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      reason: "Multa cargada dos veces por error",
    });
  });

  it("voidVesselInspection anula por id sin usar DELETE", async () => {
    const fetchMock = stubFetch();
    await voidVesselInspection("abc123", "Inspección cargada sobre otro buque");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/vesselInspections/abc123/void");
    expect(options.method).toBe("POST");
  });

  it("la búsqueda previa a anular usa GET", async () => {
    const fetchMock = stubFetch();
    await carFineForVoid(12);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/carFines/findBy/number/void?fine_number=12");
    expect(options.method).toBeUndefined();
  });
});
