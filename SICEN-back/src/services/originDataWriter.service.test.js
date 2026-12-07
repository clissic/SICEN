import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insertManyAis: vi.fn(async () => []),
  insertManyGaps: vi.fn(async () => []),
  insertManyProviders: vi.fn(async () => []),
  findOneAndUpdateSim: vi.fn(async () => ({})),
}));

vi.mock("../config/env.config.js", () => ({
  default: {
    originDataEnabled: true,
    originBatchSize: 2,
    originFlushMs: 10_000,
    aisRawTtlDays: 7,
    providerResponseTtlDays: 30,
    simulationRunTtlDays: 90,
    aisSignalGapMinutes: 15,
  },
}));

vi.mock("../DAO/models/mongoose/aisRawMessages.mongoose.js", () => ({
  AisRawMessageMongoose: { insertMany: mocks.insertManyAis },
}));
vi.mock("../DAO/models/mongoose/aisSignalGaps.mongoose.js", () => ({
  AisSignalGapMongoose: { insertMany: mocks.insertManyGaps },
}));
vi.mock("../DAO/models/mongoose/providerResponses.mongoose.js", () => ({
  ProviderResponseMongoose: { insertMany: mocks.insertManyProviders },
}));
vi.mock("../DAO/models/mongoose/simulationRuns.mongoose.js", () => ({
  SimulationRunMongoose: { findOneAndUpdate: mocks.findOneAndUpdateSim },
}));
vi.mock("../utils/logger.js", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), warning: vi.fn() },
}));

import {
  _originDataWriterTestState,
  _resetOriginDataWriterForTests,
  enqueueAisRawMessage,
  enqueueProviderResponse,
  flushOriginDataQueues,
} from "./originDataWriter.service.js";

describe("originDataWriter", () => {
  beforeEach(() => {
    _resetOriginDataWriterForTests();
    mocks.insertManyAis.mockClear();
    mocks.insertManyGaps.mockClear();
    mocks.insertManyProviders.mockClear();
  });

  afterEach(() => {
    _resetOriginDataWriterForTests();
  });

  it("hace flush y no tira si insertMany falla", async () => {
    mocks.insertManyAis.mockRejectedValueOnce(new Error("mongo down"));
    enqueueAisRawMessage({
      source: "aisstream",
      raw: '{"a":1}',
      mmsi: "111111111",
    });
    expect(_originDataWriterTestState().queues.ais).toHaveLength(1);
    await flushOriginDataQueues();
    expect(mocks.insertManyAis).toHaveBeenCalled();
    expect(_originDataWriterTestState().queues.ais).toHaveLength(0);
  });

  it("detecta hueco de señal al volver después del umbral", async () => {
    const t0 = new Date("2026-03-01T10:00:00.000Z");
    const t1 = new Date("2026-03-01T10:20:00.000Z");
    enqueueAisRawMessage({
      source: "nmea-udp",
      raw: "line1",
      mmsi: "222222222",
      receivedAt: t0,
    });
    enqueueAisRawMessage({
      source: "nmea-udp",
      raw: "line2",
      mmsi: "222222222",
      receivedAt: t1,
    });
    expect(_originDataWriterTestState().queues.gaps.length).toBeGreaterThan(0);
    await flushOriginDataQueues();
    expect(mocks.insertManyGaps).toHaveBeenCalled();
    const gapDocs = mocks.insertManyGaps.mock.calls[0][0];
    expect(gapDocs[0].mmsi).toBe("222222222");
    expect(gapDocs[0].gapMinutes).toBe(20);
  });

  it("omite API keys al guardar respuestas de proveedores", async () => {
    enqueueProviderResponse({
      provider: "skylight",
      endpoint: "POST graphql",
      params: { apiKey: "should-not-store", limit: 10 },
      raw: '{"data":{}}',
    });
    await flushOriginDataQueues();
    const docs = mocks.insertManyProviders.mock.calls[0][0];
    expect(docs[0].params.apiKey).toBeUndefined();
    expect(docs[0].params.limit).toBe(10);
    expect(docs[0].rawSha256).toMatch(/^[a-f0-9]{64}$/);
  });
});
