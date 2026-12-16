import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../services/users.service.js", () => ({
  userService: { findById: vi.fn() },
}));

vi.mock("../services/authSessions.service.js", () => ({
  findActiveSessionByJti: vi.fn(),
}));

import { checkLogin } from "./auth.js";
import { signAccessToken } from "../utils/jwt.util.js";
import { userService } from "../services/users.service.js";
import { findActiveSessionByJti } from "../services/authSessions.service.js";

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.headersSent = true;
      this.body = payload;
      return this;
    },
  };
}

describe("logout de una sesión no invalida otra de la misma cuenta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sesión B sigue válida después de revocar solo la A", async () => {
    const userId = "user-shared-1";
    userService.findById.mockResolvedValue({
      _id: userId,
      email: "shared@sicen.test",
      role: "user",
      password: "hash",
      tokenVersion: 0,
      mfa: { enabled: false },
    });

    findActiveSessionByJti.mockImplementation(async (jti) => {
      if (jti === "session-a") return null;
      if (jti === "session-b") {
        return {
          jti: "session-b",
          userId,
          revokedAt: null,
          expiresAt: new Date(Date.now() + 3600000),
        };
      }
      return null;
    });

    const tokenA = signAccessToken(userId, 0, "session-a");
    const tokenB = signAccessToken(userId, 0, "session-b");

    const resA = mockRes();
    await checkLogin(
      { headers: { authorization: `Bearer ${tokenA}` } },
      resA,
      () => {}
    );
    expect(resA.statusCode).toBe(401);
    expect(resA.body.code).toBe("SESSION_REVOKED");

    const resB = mockRes();
    let nextCalled = false;
    await checkLogin(
      { headers: { authorization: `Bearer ${tokenB}` } },
      resB,
      () => {
        nextCalled = true;
      }
    );
    expect(nextCalled).toBe(true);
    expect(resB.statusCode).toBe(200);
  });

  it("tras logout-all (tv incrementada) ninguna sesión previa vale", async () => {
    const userId = "user-shared-1";
    userService.findById.mockResolvedValue({
      _id: userId,
      email: "shared@sicen.test",
      role: "user",
      password: "hash",
      tokenVersion: 1,
      mfa: { enabled: false },
    });

    const oldToken = signAccessToken(userId, 0, "session-old");
    const res = mockRes();
    await checkLogin(
      { headers: { authorization: `Bearer ${oldToken}` } },
      res,
      () => {}
    );
    expect(res.statusCode).toBe(401);
    expect(res.body.msg).toMatch(/sesión fue cerrada/i);
    expect(findActiveSessionByJti).not.toHaveBeenCalled();
  });
});
