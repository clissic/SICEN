import { describe, expect, it, vi, beforeEach } from "vitest";
import jwt from "jsonwebtoken";
import { checkLogin, optionalJwt } from "./auth.js";
import { signAccessToken } from "../utils/jwt.util.js";
import { userService } from "../services/users.service.js";
import { findActiveSessionByJti } from "../services/authSessions.service.js";

vi.mock("../utils/logger.js", () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

vi.mock("../services/users.service.js", () => ({
  userService: {
    findById: vi.fn(),
  },
}));

vi.mock("../services/authSessions.service.js", () => ({
  findActiveSessionByJti: vi.fn(),
}));

describe("auth middlewares con tokenVersion y sesiones", () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      headers: {},
      user: null,
      sessionJti: null,
    };
    res = {
      headersSent: false,
      status: vi.fn(function status(code) {
        this.statusCode = code;
        return this;
      }),
      json: vi.fn(function json(body) {
        this.headersSent = true;
        this.body = body;
        return this;
      }),
    };
    next = vi.fn();
    vi.clearAllMocks();
  });

  describe("checkLogin", () => {
    it("rechaza request sin token", async () => {
      await checkLogin(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: false,
          msg: expect.stringContaining("iniciar sesión"),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("rechaza token con formato inválido", async () => {
      req.headers.authorization = "Bearer token-invalido";
      await checkLogin(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: false,
          msg: expect.stringContaining("inválido"),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("rechaza access token sin jti", async () => {
      const token = signAccessToken("user-test-1", 0);
      req.headers.authorization = `Bearer ${token}`;
      await checkLogin(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: false,
          code: "SESSION_REQUIRED",
        })
      );
      expect(next).not.toHaveBeenCalled();
    });

    it("rechaza sesión revocada aunque tokenVersion coincida", async () => {
      userService.findById.mockResolvedValueOnce({
        _id: "user-test-1",
        email: "a@b.c",
        tokenVersion: 1,
        password: "x",
      });
      findActiveSessionByJti.mockResolvedValueOnce(null);
      const token = signAccessToken("user-test-1", 1, "revoked-jti");
      req.headers.authorization = `Bearer ${token}`;
      await checkLogin(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: false,
          code: "SESSION_REVOKED",
        })
      );
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe("optionalJwt", () => {
    it("permite request sin token (req.user = null)", async () => {
      await optionalJwt(req, res, next);
      expect(req.user).toBeNull();
      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    it("rechaza token con formato inválido", async () => {
      req.headers.authorization = "Bearer token-invalido";
      await optionalJwt(req, res, next);
      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: false,
          msg: expect.stringContaining("inválido"),
        })
      );
      expect(next).not.toHaveBeenCalled();
    });
  });
});

describe("tokenVersion y jti en payload JWT", () => {
  it("incluye tokenVersion y jti en el JWT generado", () => {
    const userId = "user-test-1";
    const tokenVersion = 5;
    const token = signAccessToken(userId, tokenVersion, "jti-abc");
    const decoded = jwt.decode(token);
    expect(decoded.sub).toBe(userId);
    expect(decoded.tv).toBe(tokenVersion);
    expect(decoded.jti).toBe("jti-abc");
  });
});
