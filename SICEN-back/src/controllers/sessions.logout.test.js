import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: {
    info: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

const revokeSessionByJti = vi.fn();
const revokeAllSessionsAndBumpTokenVersion = vi.fn();
const issueAccessSession = vi.fn();

vi.mock("../services/authSessions.service.js", () => ({
  issueAccessSession: (...args) => issueAccessSession(...args),
  revokeSessionByJti: (...args) => revokeSessionByJti(...args),
  revokeAllSessionsAndBumpTokenVersion: (...args) =>
    revokeAllSessionsAndBumpTokenVersion(...args),
}));

import { sessionsController } from "./sessions.controller.js";

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("sessionsController logout vs logoutAll", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("logout solo revoca el jti de la sesión actual", async () => {
    const req = {
      user: { _id: "u1", email: "demo@sicen.test" },
      sessionJti: "session-a",
    };
    const res = mockRes();
    revokeSessionByJti.mockResolvedValueOnce({ modifiedCount: 1 });

    await sessionsController.logout(req, res);

    expect(revokeSessionByJti).toHaveBeenCalledWith("session-a");
    expect(revokeAllSessionsAndBumpTokenVersion).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("logout de una sesión no llama a logout-all", async () => {
    const reqA = {
      user: { _id: "u1", email: "demo@sicen.test" },
      sessionJti: "session-a",
    };
    const resA = mockRes();
    revokeSessionByJti.mockResolvedValueOnce({ modifiedCount: 1 });
    await sessionsController.logout(reqA, resA);

    expect(revokeSessionByJti).toHaveBeenCalledTimes(1);
    expect(revokeSessionByJti).toHaveBeenCalledWith("session-a");
    expect(revokeAllSessionsAndBumpTokenVersion).not.toHaveBeenCalled();
  });

  it("logoutAll incrementa tokenVersion y revoca todas las sesiones", async () => {
    const req = {
      user: { _id: "u1", email: "demo@sicen.test" },
      sessionJti: "session-a",
    };
    const res = mockRes();
    revokeAllSessionsAndBumpTokenVersion.mockResolvedValueOnce({
      _id: "u1",
      tokenVersion: 4,
    });

    await sessionsController.logoutAll(req, res);

    expect(revokeAllSessionsAndBumpTokenVersion).toHaveBeenCalledWith("u1");
    expect(revokeSessionByJti).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
    expect(res.body.msg).toMatch(/todas las sesiones/i);
  });

  it("logoutAll sin usuario autenticado responde 401", async () => {
    const req = { user: null };
    const res = mockRes();
    await sessionsController.logoutAll(req, res);
    expect(res.statusCode).toBe(401);
    expect(revokeAllSessionsAndBumpTokenVersion).not.toHaveBeenCalled();
  });
});
