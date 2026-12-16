import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: {
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("../services/tokens.service.js", () => ({
  recoverTokensService: {
    sendRecoveryToken: vi.fn(),
    recoverPass: vi.fn(),
    findOne: vi.fn(),
  },
}));

import {
  RECOVERY_REQUEST_MSG,
  tokensController,
} from "./tokens.controller.js";
import { recoverTokensService } from "../services/tokens.service.js";

describe("tokensController.recoverByEmail", () => {
  let req;
  let res;

  beforeEach(() => {
    vi.clearAllMocks();
    req = { body: { email: "alguien@example.com" } };
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
  });

  it("responde igual cuando el email existe", async () => {
    recoverTokensService.sendRecoveryToken.mockResolvedValue({ sent: true });

    await tokensController.recoverByEmail(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      msg: RECOVERY_REQUEST_MSG,
    });
  });

  it("responde igual cuando el email no existe", async () => {
    recoverTokensService.sendRecoveryToken.mockResolvedValue({ sent: false });

    await tokensController.recoverByEmail(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      msg: RECOVERY_REQUEST_MSG,
    });
  });

  it("responde igual si falla el envío del mail", async () => {
    recoverTokensService.sendRecoveryToken.mockRejectedValue(
      new Error("SMTP down")
    );

    await tokensController.recoverByEmail(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      msg: RECOVERY_REQUEST_MSG,
    });
  });
});
