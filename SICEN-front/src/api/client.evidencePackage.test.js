import { afterEach, describe, expect, it, vi } from "vitest";
import {
  evidencePackageGenerate,
  evidencePackagePublicKey,
} from "./client.js";

function stubFetch(payload = { ok: true }) {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    text: async () => JSON.stringify(payload),
  }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("cliente API de paquete de evidencia", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("evidencePackageGenerate hace POST al caso", async () => {
    const fetchMock = stubFetch({
      ok: true,
      packageId: "11111111-1111-1111-1111-111111111111",
    });
    await evidencePackageGenerate("carFine", "99");
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/evidence-packages/carFine/99");
    expect(options.method).toBe("POST");
  });

  it("evidencePackagePublicKey consulta la clave", async () => {
    const fetchMock = stubFetch({
      ok: true,
      algorithm: "ed25519",
      keyVersion: "v1",
    });
    await evidencePackagePublicKey();
    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/evidence-packages/public-key");
  });
});
