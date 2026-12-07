import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

vi.mock("../utils/custodyAudit.js", () => ({
  recordCustody: vi.fn(async () => null),
}));

const inspectionModel = vi.hoisted(() => ({
  findById: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  find: vi.fn(),
  paginate: vi.fn(),
  aggregate: vi.fn(),
  deleteOne: vi.fn(),
  findByIdAndDelete: vi.fn(),
}));

vi.mock("../DAO/models/mongoose/vesselInspections.mongoose.js", () => ({
  VesselInspectionMongoose: inspectionModel,
}));
vi.mock("../DAO/models/mongoose/vessels.mongoose.js", () => ({
  VesselMongoose: { find: vi.fn(), findById: vi.fn(), findOne: vi.fn() },
}));
vi.mock("../DAO/models/mongoose/users.mongoose.js", () => ({
  UserMongoose: { find: vi.fn(() => ({ lean: () => Promise.resolve([]) })) },
}));

import {
  getInspectionStats,
  listInspectionYears,
  listInspectionsPaginated,
  updateInspectionById,
  voidInspectionById,
} from "./vesselInspections.service.js";

const ID = "507f191e810c19729de860ea";
const ADMIN = { email: "admin@example.com", role: "admin" };
const REASON = "Inspección cargada sobre el buque equivocado";

function leanChain(value) {
  const chain = {
    select: () => chain,
    lean: () => chain,
    exec: () => Promise.resolve(value),
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return chain;
}

describe("voidInspectionById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("anula con motivo, autor y fecha, sin borrar", async () => {
    inspectionModel.findById.mockReturnValue(leanChain({ _id: ID, voidedAt: null }));
    inspectionModel.findOneAndUpdate.mockResolvedValue({
      toObject: () => ({ _id: ID, voidReason: REASON }),
    });
    const result = await voidInspectionById(ID, REASON, ADMIN);
    expect(result).toEqual({ _id: ID, voidReason: REASON });
    const [query, update] = inspectionModel.findOneAndUpdate.mock.calls[0];
    expect(query).toEqual({ _id: ID, voidedAt: null });
    expect(update.$set).toMatchObject({ voidedBy: "admin@example.com", voidReason: REASON });
    expect(update.$set.voidedAt).toBeInstanceOf(Date);
    expect(inspectionModel.deleteOne).not.toHaveBeenCalled();
    expect(inspectionModel.findByIdAndDelete).not.toHaveBeenCalled();
  });

  it("rechaza ids inválidos con 400", async () => {
    await expect(voidInspectionById("no-es-un-id", REASON, ADMIN)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("responde 404 si no existe", async () => {
    inspectionModel.findById.mockReturnValue(leanChain(null));
    await expect(voidInspectionById(ID, REASON, ADMIN)).rejects.toMatchObject({ status: 404 });
  });

  it("responde 409 si ya estaba anulada", async () => {
    inspectionModel.findById.mockReturnValue(leanChain({ _id: ID, voidedAt: new Date() }));
    await expect(voidInspectionById(ID, REASON, ADMIN)).rejects.toMatchObject({ status: 409 });
    expect(inspectionModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("responde 409 si otra anulación se adelantó", async () => {
    inspectionModel.findById.mockReturnValue(leanChain({ _id: ID, voidedAt: null }));
    inspectionModel.findOneAndUpdate.mockResolvedValue(null);
    await expect(voidInspectionById(ID, REASON, ADMIN)).rejects.toMatchObject({ status: 409 });
  });
});

describe("listados de inspecciones y anuladas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    inspectionModel.paginate.mockResolvedValue({ docs: [], totalDocs: 0 });
  });

  it("excluye anuladas por defecto", async () => {
    await listInspectionsPaginated({});
    expect(inspectionModel.paginate.mock.calls[0][0]).toMatchObject({ voidedAt: null });
  });

  it("puede listar solo las anuladas o incluirlas", async () => {
    await listInspectionsPaginated({ voided: "only" });
    expect(inspectionModel.paginate.mock.calls[0][0]).toMatchObject({
      voidedAt: { $ne: null },
    });
    await listInspectionsPaginated({ voided: "include" });
    expect(inspectionModel.paginate.mock.calls[1][0]).not.toHaveProperty("voidedAt");
  });

  it("las estadísticas y los años no cuentan inspecciones anuladas", async () => {
    inspectionModel.find.mockReturnValue(leanChain([]));
    await getInspectionStats({ year: 2026 });
    expect(inspectionModel.find.mock.calls[0][0]).toMatchObject({ voidedAt: null });
    inspectionModel.aggregate.mockResolvedValue([]);
    await listInspectionYears();
    expect(inspectionModel.aggregate.mock.calls[0][0][0].$match).toMatchObject({
      voidedAt: null,
    });
  });

  it("no deja modificar una inspección anulada", async () => {
    inspectionModel.findById.mockReturnValue({
      exec: () => Promise.resolve({ _id: ID, voidedAt: new Date() }),
    });
    await expect(updateInspectionById(ID, {}, ADMIN)).rejects.toMatchObject({
      status: 409,
    });
  });
});
