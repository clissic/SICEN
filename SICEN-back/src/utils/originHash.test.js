import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { computeExpireAt, sha256Hex, sha256OfJson } from "./originHash.js";

describe("originHash", () => {
  it("sha256Hex coincide con node:crypto", () => {
    const value = "!AIVDM,1,1,,A,13@test,0*7F";
    expect(sha256Hex(value)).toBe(
      createHash("sha256").update(value, "utf8").digest("hex")
    );
    expect(sha256Hex(value)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("sha256OfJson es estable para el mismo objeto", () => {
    expect(sha256OfJson({ a: 1, b: [2] })).toBe(
      sha256Hex(JSON.stringify({ a: 1, b: [2] }))
    );
  });

  it("computeExpireAt suma días", () => {
    const from = new Date("2026-01-01T00:00:00.000Z");
    const expire = computeExpireAt(from, 7);
    expect(expire.toISOString()).toBe("2026-01-08T00:00:00.000Z");
  });
});
