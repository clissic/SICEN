import { beforeEach, describe, expect, it, vi } from "vitest";

const createMock = vi.fn();
const findOneMock = vi.fn();
const updateOneMock = vi.fn();
const updateManyMock = vi.fn();
const findOneAndUpdateMock = vi.fn();

vi.mock("../DAO/models/mongoose/authSessions.mongoose.js", () => ({
  AuthSessionMongoose: {
    create: (...args) => createMock(...args),
    findOne: (...args) => findOneMock(...args),
    updateOne: (...args) => updateOneMock(...args),
    updateMany: (...args) => updateManyMock(...args),
  },
}));

vi.mock("../DAO/models/mongoose/users.mongoose.js", () => ({
  UserMongoose: {
    findOneAndUpdate: (...args) => findOneAndUpdateMock(...args),
  },
}));

vi.mock("../utils/logger.js", () => ({
  logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../utils/jwt.util.js", () => ({
  signAccessToken: vi.fn((userId, tv, jti) => `token:${userId}:${tv}:${jti}`),
}));

import {
  findActiveSessionByJti,
  issueAccessSession,
  revokeAllSessionsAndBumpTokenVersion,
  revokeAllSessionsForUser,
  revokeSessionByJti,
} from "./authSessions.service.js";
import { signAccessToken } from "../utils/jwt.util.js";

describe("authSessions.service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("issueAccessSession crea sesión y firma JWT con jti", async () => {
    createMock.mockResolvedValueOnce({});
    const user = { _id: "u1", tokenVersion: 2 };
    const issued = await issueAccessSession(user, {
      userAgent: "Vitest",
      ip: "127.0.0.1",
    });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u1",
        jti: expect.any(String),
        userAgent: "Vitest",
        ip: "127.0.0.1",
      })
    );
    expect(signAccessToken).toHaveBeenCalledWith("u1", 2, issued.jti);
    expect(issued.token).toContain(issued.jti);
  });

  it("findActiveSessionByJti ignora sesiones revocadas o vencidas", async () => {
    findOneMock.mockResolvedValueOnce({
      jti: "a",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 10000),
    });
    expect(await findActiveSessionByJti("a")).toBeNull();

    findOneMock.mockResolvedValueOnce({
      jti: "b",
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    });
    expect(await findActiveSessionByJti("b")).toBeNull();

    const active = {
      jti: "c",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 10000),
    };
    findOneMock.mockResolvedValueOnce(active);
    expect(await findActiveSessionByJti("c")).toBe(active);
  });

  it("revokeSessionByJti solo marca la sesión indicada", async () => {
    updateOneMock.mockResolvedValueOnce({ modifiedCount: 1 });
    await revokeSessionByJti("only-this");
    expect(updateOneMock).toHaveBeenCalledWith(
      { jti: "only-this", revokedAt: null },
      { $set: { revokedAt: expect.any(Date) } }
    );
  });

  it("revokeAllSessionsAndBumpTokenVersion revoca todas e incrementa tv", async () => {
    updateManyMock.mockResolvedValueOnce({ modifiedCount: 2 });
    findOneAndUpdateMock.mockResolvedValueOnce({
      _id: "u1",
      tokenVersion: 5,
    });
    const updated = await revokeAllSessionsAndBumpTokenVersion("u1");
    expect(updateManyMock).toHaveBeenCalledWith(
      { userId: "u1", revokedAt: null },
      { $set: { revokedAt: expect.any(Date) } }
    );
    expect(findOneAndUpdateMock).toHaveBeenCalledWith(
      { _id: "u1" },
      { $inc: { tokenVersion: 1 } },
      { new: true }
    );
    expect(updated.tokenVersion).toBe(5);
  });

  it("revokeAllSessionsForUser revoca todas las sesiones del usuario", async () => {
    updateManyMock.mockResolvedValueOnce({ modifiedCount: 3 });
    const result = await revokeAllSessionsForUser("u1");
    expect(result.modifiedCount).toBe(3);
  });
});
