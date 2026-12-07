import { beforeEach, describe, expect, it, vi } from "vitest";

const vesselModel = vi.hoisted(() => ({
  findOne: vi.fn(),
  findById: vi.fn(),
  deleteOne: vi.fn(),
}));

const inspectionModel = vi.hoisted(() => ({
  countDocuments: vi.fn(),
}));

vi.mock("../DAO/models/mongoose/vessels.mongoose.js", () => ({
  VesselMongoose: vesselModel,
  ensureVesselFinesShape: (x) => x,
}));

vi.mock("../DAO/models/mongoose/vesselInspections.mongoose.js", () => ({
  VesselInspectionMongoose: inspectionModel,
}));

vi.mock("./vesselInspections.service.js", () => ({
  createPlaceholderInspectionForVessel: vi.fn(),
}));

vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), warning: vi.fn() },
}));

import { deleteVesselByIdentifier } from "./vessels.service.js";

function leanExec(value) {
  return {
    lean: () => ({
      exec: async () => value,
    }),
    exec: async () => value,
  };
}

describe("deleteVesselByIdentifier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("bloquea el borrado si hay inspecciones asociadas", async () => {
    vesselModel.findOne.mockReturnValue(
      leanExec({ _id: "507f191e810c19729de860ea", id: "V-1" })
    );
    inspectionModel.countDocuments.mockReturnValue({
      exec: async () => 3,
    });

    const result = await deleteVesselByIdentifier("V-1");
    expect(result).toEqual({
      ok: false,
      reason: "has_inspections",
      inspectionCount: 3,
    });
    expect(vesselModel.deleteOne).not.toHaveBeenCalled();
  });

  it("borra si no hay inspecciones", async () => {
    vesselModel.findOne.mockReturnValue(
      leanExec({ _id: "507f191e810c19729de860ea", id: "V-2" })
    );
    inspectionModel.countDocuments.mockReturnValue({
      exec: async () => 0,
    });
    vesselModel.deleteOne.mockReturnValue({
      exec: async () => ({ deletedCount: 1 }),
    });

    const result = await deleteVesselByIdentifier("V-2");
    expect(result).toEqual({ ok: true, reason: "deleted" });
    expect(vesselModel.deleteOne).toHaveBeenCalled();
  });
});
