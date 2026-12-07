import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const carService = vi.hoisted(() => ({
  findByNumber: vi.fn(),
  voidByNumber: vi.fn(),
  findOneAndUpdate: vi.fn(),
}));
const shipService = vi.hoisted(() => ({
  findByNumber: vi.fn(),
  voidByNumber: vi.fn(),
  findOneAndUpdate: vi.fn(),
}));
const personalService = vi.hoisted(() => ({
  findByNumber: vi.fn(),
  voidByNumber: vi.fn(),
  findOneAndUpdate: vi.fn(),
}));
const carModel = vi.hoisted(() => ({ paginate: vi.fn(), countDocuments: vi.fn() }));
const shipModel = vi.hoisted(() => ({ paginate: vi.fn(), countDocuments: vi.fn() }));
const personalModel = vi.hoisted(() => ({ paginate: vi.fn(), countDocuments: vi.fn() }));

vi.mock("../services/carFines.service.js", () => ({ carFinesServices: carService }));
vi.mock("../services/shipFines.service.js", () => ({ shipFinesServices: shipService }));
vi.mock("../services/personalFines.service.js", () => ({
  personalFinesServices: personalService,
}));
vi.mock("../services/users.service.js", () => ({
  userService: { pullFineFromAllUsers: vi.fn(async () => ({ modifiedCount: 0 })) },
}));
vi.mock("../utils/custodyAudit.js", () => ({
  recordCustodyFromReq: vi.fn(async () => null),
  recordCustody: vi.fn(async () => null),
}));
vi.mock("../DAO/models/mongoose/carFines.mongoose.js", () => ({ CarFinesMongoose: carModel }));
vi.mock("../DAO/models/mongoose/shipFines.mongoose.js", () => ({ ShipFinesMongoose: shipModel }));
vi.mock("../DAO/models/mongoose/personalFines.mongoose.js", () => ({
  PersonalFinesMongoose: personalModel,
}));

import { carFinesController } from "./carFines.controller.js";
import { personalFinesController } from "./personalFines.controller.js";
import { shipFinesController } from "./shipFines.controller.js";

const CASES = [
  { name: "car", controller: carFinesController, service: carService, model: carModel, paginatedKey: "carFine" },
  { name: "ship", controller: shipFinesController, service: shipService, model: shipModel, paginatedKey: "shipFine" },
  { name: "personal", controller: personalFinesController, service: personalService, model: personalModel, paginatedKey: "personalFine" },
];

const ADMIN = { email: "admin@example.com", role: "admin", rank: "X", first_name: "A", last_name: "B" };
const CONTABLE = { email: "contable@example.com", role: "contable", rank: "X", first_name: "C", last_name: "D" };
const GOOD_REASON = "Multa cargada dos veces por error";

function fakeRes() {
  const res = { statusCode: 200, body: undefined };
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
}

describe.each(CASES)("anulación de multas ($name)", ({ controller, service, model }) => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("anula con motivo, pasa el usuario y responde 200", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: null });
    service.voidByNumber.mockResolvedValue({ fine_number: 7, voidReason: GOOD_REASON });
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: `  ${GOOD_REASON}  ` } },
      res
    );
    expect(res.statusCode).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(service.voidByNumber).toHaveBeenCalledWith(7, GOOD_REASON, ADMIN);
  });

  it("exige un motivo de al menos 10 caracteres", async () => {
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: "corto" } },
      res
    );
    expect(res.statusCode).toBe(400);
    expect(service.voidByNumber).not.toHaveBeenCalled();
  });

  it("rechaza un número de multa inválido", async () => {
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "abc" }, body: { reason: GOOD_REASON } },
      res
    );
    expect(res.statusCode).toBe(400);
    expect(service.findByNumber).not.toHaveBeenCalled();
  });

  it("responde 404 si la multa no existe", async () => {
    service.findByNumber.mockResolvedValue(null);
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: GOOD_REASON } },
      res
    );
    expect(res.statusCode).toBe(404);
    expect(service.voidByNumber).not.toHaveBeenCalled();
  });

  it("responde 409 si ya estaba anulada y no la vuelve a anular", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: new Date() });
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: GOOD_REASON } },
      res
    );
    expect(res.statusCode).toBe(409);
    expect(service.voidByNumber).not.toHaveBeenCalled();
  });

  it("responde 409 si otra anulación se adelantó", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: null });
    service.voidByNumber.mockResolvedValue(null);
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: GOOD_REASON } },
      res
    );
    expect(res.statusCode).toBe(409);
  });

  it("responde 500 sin filtrar detalles si falla la base", async () => {
    service.findByNumber.mockRejectedValue(new Error("boom interno"));
    const res = fakeRes();
    await controller.voidByNumber(
      { user: ADMIN, params: { fine_number: "7" }, body: { reason: GOOD_REASON } },
      res
    );
    expect(res.statusCode).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("boom");
  });

  it("no expone métodos de borrado físico", () => {
    expect(controller.deleteOne).toBeUndefined();
    expect(controller.findByNumberAndDelete).toBeUndefined();
  });

  it("el listado excluye anuladas por defecto y para roles sin permiso", async () => {
    model.paginate.mockResolvedValue({ docs: [], totalDocs: 0 });
    await controller.paginateList({ user: CONTABLE, query: { voided: "only" } }, fakeRes());
    expect(model.paginate.mock.calls[0][0]).toEqual({ voidedAt: null });
    await controller.paginateList({ user: ADMIN, query: {} }, fakeRes());
    expect(model.paginate.mock.calls[1][0]).toEqual({ voidedAt: null });
  });

  it("un admin puede pedir solo las anuladas o incluirlas", async () => {
    model.paginate.mockResolvedValue({ docs: [], totalDocs: 0 });
    await controller.paginateList({ user: ADMIN, query: { voided: "only" } }, fakeRes());
    expect(model.paginate.mock.calls[0][0]).toEqual({ voidedAt: { $ne: null } });
    await controller.paginateList({ user: ADMIN, query: { voided: "include" } }, fakeRes());
    expect(model.paginate.mock.calls[1][0]).toEqual({});
  });

  it("el listado informa motivo, autor y fecha de anulación", async () => {
    const voidedAt = new Date("2026-01-02T03:04:05.000Z");
    model.paginate.mockResolvedValue({
      docs: [
        {
          _id: "1",
          fine_number: 3,
          voidedAt,
          voidedBy: "admin@example.com",
          voidReason: GOOD_REASON,
        },
      ],
      totalDocs: 1,
    });
    const res = fakeRes();
    await controller.paginateList({ user: ADMIN, query: { voided: "only" } }, res);
    expect(res.body.payload.paginatedFines[0]).toMatchObject({
      voidedAt,
      voidedBy: "admin@example.com",
      voidReason: GOOD_REASON,
    });
  });

  it("los conteos no incluyen multas anuladas", async () => {
    model.countDocuments.mockResolvedValue(0);
    await controller.getCounts({ user: ADMIN }, fakeRes());
    for (const [filter] of model.countDocuments.mock.calls) {
      expect(filter.voidedAt).toBeNull();
    }
  });

  it("no permite buscar para modificar una multa anulada", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: new Date() });
    const res = fakeRes();
    await controller.findByNumberAndRenderForUpdate(
      { user: CONTABLE, query: { fine_number: "7" } },
      res
    );
    expect(res.statusCode).toBe(409);
  });

  it("no permite modificar una multa anulada", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: new Date() });
    const res = fakeRes();
    await controller.findByNumberAndUpdate(
      {
        user: CONTABLE,
        params: { fine_number: "7" },
        query: {},
        body: { fine_amount: "100" },
      },
      res
    );
    expect(res.statusCode).toBe(409);
    expect(service.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("al modificar ignora los campos de anulación y evidencia enviados por el cliente", async () => {
    service.findByNumber.mockResolvedValue({ fine_number: 7, voidedAt: null, fine_proves: [] });
    service.findOneAndUpdate.mockResolvedValue({ fine_number: 7 });
    const res = fakeRes();
    await controller.findByNumberAndUpdate(
      {
        user: CONTABLE,
        params: { fine_number: "7" },
        query: {},
        body: {
          fine_amount: "100",
          voidedAt: null,
          voidReason: "x",
          fine_proves_evidence: [],
          fine_datetime_utc: "2020-01-01",
        },
      },
      res
    );
    expect(res.statusCode).toBe(200);
    const [query, update] = service.findOneAndUpdate.mock.calls[0];
    expect(query).toMatchObject({ voidedAt: null });
    expect(update.fine_amount).toBe(100);
    for (const key of ["voidedAt", "voidReason", "fine_proves_evidence", "fine_datetime_utc"]) {
      expect(update).not.toHaveProperty(key);
    }
  });
});
