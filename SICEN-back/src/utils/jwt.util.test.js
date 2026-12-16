import { describe, expect, it } from "vitest";
import { signAccessToken, verifyAccessToken } from "./jwt.util.js";
import jwt from "jsonwebtoken";
import env from "../config/env.config.js";

describe("JWT con tokenVersion y jti", () => {
  it("genera JWT con tokenVersion y jti en el payload", () => {
    const userId = "507f1f77bcf86cd799439011";
    const tokenVersion = 3;
    const token = signAccessToken(userId, tokenVersion, "jti-1");
    expect(token).toBeTruthy();
    const decoded = jwt.decode(token);
    expect(decoded.sub).toBe(userId);
    expect(decoded.tv).toBe(tokenVersion);
    expect(decoded.jti).toBe("jti-1");
  });

  it("tokenVersion default es 0 si no se especifica", () => {
    const userId = "507f1f77bcf86cd799439011";
    const token = signAccessToken(userId);
    const decoded = jwt.decode(token);
    expect(decoded.tv).toBe(0);
    expect(decoded.jti).toBeUndefined();
  });

  it("verifyAccessToken valida el token correctamente", () => {
    const userId = "507f1f77bcf86cd799439011";
    const tokenVersion = 2;
    const token = signAccessToken(userId, tokenVersion, "jti-2");
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe(userId);
    expect(decoded.tv).toBe(tokenVersion);
    expect(decoded.jti).toBe("jti-2");
  });

  it("verifyAccessToken rechaza tokens con firma inválida", () => {
    const fakeToken = jwt.sign(
      { sub: "507f1f77bcf86cd799439011", tv: 1, jti: "x" },
      "wrong-secret",
      { expiresIn: "1h" }
    );
    expect(() => verifyAccessToken(fakeToken)).toThrow();
  });

  it("verifyAccessToken rechaza tokens expirados", () => {
    const userId = "507f1f77bcf86cd799439011";
    const expiredToken = jwt.sign(
      { sub: userId, tv: 0, jti: "expired" },
      env.jwtSecret,
      { expiresIn: "-1h" }
    );
    expect(() => verifyAccessToken(expiredToken)).toThrow();
  });
});
