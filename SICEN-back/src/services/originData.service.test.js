import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  aisFind: vi.fn(),
  gapFind: vi.fn(),
  vesselFind: vi.fn(),
  recordCustody: vi.fn(async () => null),
  updateMany: vi.fn(() => ({
    exec: async () => ({ matchedCount: 2, modifiedCount: 2 }),
  })),
}));

vi.mock("../DAO/models/mongoose/aisRawMessages.mongoose.js", () => ({
  AisRawMessageMongoose: {
    find: mocks.aisFind,
    updateMany: mocks.updateMany,
  },
}));
vi.mock("../DAO/models/mongoose/aisSignalGaps.mongoose.js", () => ({
  AisSignalGapMongoose: { find: mocks.gapFind },
}));
vi.mock("../DAO/models/mongoose/providerResponses.mongoose.js", () => ({
  ProviderResponseMongoose: {},
}));
vi.mock("../DAO/models/mongoose/simulationRuns.mongoose.js", () => ({
  SimulationRunMongoose: {},
}));
vi.mock("../DAO/models/mongoose/vessels.mongoose.js", () => ({
  VesselMongoose: {
    findOne: (...args) => mocks.vesselFind(...args),
  },
}));
vi.mock("./aisBridge.service.js", () => ({
  getCachedAisVessel: () => null,
}));
vi.mock("../utils/custodyAudit.js", () => ({
  recordCustody: mocks.recordCustody,
}));
vi.mock("../config/env.config.js", () => ({
  default: {
    aisRawTtlDays: 7,
    providerResponseTtlDays: 30,
    simulationRunTtlDays: 90,
  },
}));

import { createHash } from "node:crypto";
import { listAisRawByMmsi, pinOriginRecords } from "./originData.service.js";

function leanChain(docs) {
  return {
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    lean() {
      return this;
    },
    exec: async () => docs,
  };
}

describe("originData.service", () => {
  beforeEach(() => {
    mocks.aisFind.mockReset();
    mocks.gapFind.mockReset();
    mocks.vesselFind.mockReset();
    mocks.vesselFind.mockReturnValue({
      select() {
        return this;
      },
      lean() {
        return this;
      },
      exec: async () => null,
    });
    mocks.recordCustody.mockClear();
    mocks.updateMany.mockClear();
  });

  it("lista mensajes, gaps y verifica hashes", async () => {
    const raw = '{"x":1}';
    const sha = createHash("sha256").update(raw, "utf8").digest("hex");
    mocks.aisFind.mockReturnValue(
      leanChain([
        {
          _id: "507f191e810c19729de860ea",
          raw,
          rawSha256: sha,
          receivedAt: new Date("2026-03-01T12:00:00.000Z"),
        },
      ])
    );
    mocks.gapFind.mockReturnValue(leanChain([]));

    const result = await listAisRawByMmsi({
      mmsi: "123456789",
      from: "2026-03-01T00:00:00.000Z",
      to: "2026-03-02T00:00:00.000Z",
    });
    expect(result.evidenceIntact).toBe(true);
    expect(result.vessel.mmsi).toBe("123456789");
    expect(result.vessel.inRegistry).toBe(false);
    expect(result.hashChecks[0].matches).toBe(true);
    expect(result.messages).toHaveLength(1);
  });

  it("fija un rango y registra custodia", async () => {
    const result = await pinOriginRecords({
      kind: "aisRawMessage",
      mmsi: "123456789",
      from: "2026-03-01T00:00:00.000Z",
      to: "2026-03-02T00:00:00.000Z",
      label: "Causa demo",
      user: { email: "admin@example.com", role: "admin", _id: "u1" },
    });
    expect(result.modified).toBe(2);
    expect(mocks.updateMany).toHaveBeenCalled();
    expect(mocks.recordCustody).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "pin",
        entityType: "originPin",
        actorEmail: "admin@example.com",
      })
    );
  });
});
