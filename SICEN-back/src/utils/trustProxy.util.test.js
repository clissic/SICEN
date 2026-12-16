import { describe, expect, it } from "vitest";
import { parseTrustProxy } from "./trustProxy.util.js";

describe("parseTrustProxy", () => {
  it("por defecto / vacío / false es el valor seguro (false)", () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy(null)).toBe(false);
    expect(parseTrustProxy("")).toBe(false);
    expect(parseTrustProxy("false")).toBe(false);
    expect(parseTrustProxy("0")).toBe(false);
    expect(parseTrustProxy("no")).toBe(false);
    expect(parseTrustProxy("off")).toBe(false);
  });

  it("acepta true y números de hops", () => {
    expect(parseTrustProxy("true")).toBe(true);
    expect(parseTrustProxy("yes")).toBe(true);
    expect(parseTrustProxy("1")).toBe(1);
    expect(parseTrustProxy("2")).toBe(2);
  });

  it("acepta listas de subnets o un nombre de confianza", () => {
    expect(parseTrustProxy("loopback")).toBe("loopback");
    expect(parseTrustProxy("127.0.0.1,10.0.0.0/8")).toEqual([
      "127.0.0.1",
      "10.0.0.0/8",
    ]);
  });
});
