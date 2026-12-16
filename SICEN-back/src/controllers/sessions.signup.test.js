import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserMongoose } from "../DAO/models/mongoose/users.mongoose.js";
import { userService } from "../services/users.service.js";
import { sessionsController } from "./sessions.controller.js";

vi.mock("../utils/logger.js", () => ({
  logger: { info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

vi.mock("../services/users.service.js", () => ({
  userService: { create: vi.fn() },
}));

describe("sessionsController.signup", () => {
  let res;

  beforeEach(() => {
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    vi.spyOn(UserMongoose, "findOne").mockResolvedValue(null);
    userService.create.mockReset();
  });

  function body() {
    return {
      first_name: "Ana",
      last_name: "Perez",
      rank: "Oficial",
      email: "ana.perez@armada.mil.uy",
      password: "Secreta1!",
    };
  }

  it("pide sesión", async () => {
    await sessionsController.signup({ body: body(), user: null }, res);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(userService.create).not.toHaveBeenCalled();
  });

  it("rechaza a quien no es administrador", async () => {
    await sessionsController.signup(
      { body: body(), user: { role: "user", email: "a@armada.mil.uy" } },
      res
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(userService.create).not.toHaveBeenCalled();
  });

  it("rechaza un email que no es de la Armada", async () => {
    await sessionsController.signup(
      {
        body: { ...body(), email: "ana@gmail.com" },
        user: { role: "admin", email: "admin@armada.mil.uy" },
      },
      res
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      ok: false,
      msg: "Solo se pueden crear cuentas con un email @armada.mil.uy.",
    });
    expect(userService.create).not.toHaveBeenCalled();
  });
});
