import { describe, expect, it } from "vitest";
import {
  buildObjectKey,
  extensionFromNameOrMime,
  leafFromObjectKey,
  webPathForPurposeLeaf,
} from "./objectKey.js";

describe("objectKey", () => {
  it("arma key con propósito, usuario, fecha UTC y uuid", () => {
    const now = new Date(Date.UTC(2026, 2, 7, 12, 0, 0));
    const { key, leaf, purpose } = buildObjectKey({
      purpose: "carFineProves",
      userId: "abc123",
      originalName: "foto del usuario.jpg",
      mimeType: "image/jpeg",
      now,
      id: "11111111-2222-3333-4444-555555555555",
    });
    expect(purpose).toBe("carFineProves");
    expect(leaf).toBe("11111111-2222-3333-4444-555555555555.jpg");
    expect(key).toBe(
      "carFineProves/abc123/2026/03/07/11111111-2222-3333-4444-555555555555.jpg"
    );
    expect(key.includes("foto")).toBe(false);
  });

  it("rechaza svg", () => {
    expect(() =>
      buildObjectKey({
        purpose: "x",
        userId: "u",
        originalName: "evil.svg",
        mimeType: "image/svg+xml",
      })
    ).toThrow(/SVG/i);
  });

  it("extiende desde mime si el nombre no trae extensión útil", () => {
    expect(extensionFromNameOrMime("sin-ext", "application/pdf")).toBe("pdf");
    expect(leafFromObjectKey("a/b/c.d")).toBe("c.d");
    expect(webPathForPurposeLeaf("carFineProves", "x.jpg")).toBe(
      "/uploads/carFineProves/x.jpg"
    );
  });
});
