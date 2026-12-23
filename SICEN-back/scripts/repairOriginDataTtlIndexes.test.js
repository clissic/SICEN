import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  assessExpireAtIndex,
  assertOriginTtlBackupFile,
  countOriginCollectionDocs,
  EXPECTED_EXPIRE_AT_INDEX,
  repairOriginDataTtlIndexes,
} from "./repairOriginDataTtlIndexes.js";

function createFakeCollection({
  name,
  indexes = [],
  counts = {
    total: 0,
    pinned: 0,
    expiredUnpinned: 0,
    withoutExpireAt: 0,
  },
} = {}) {
  const state = {
    indexes: indexes.map((index) => ({ ...index })),
    dropCalls: [],
    createCalls: [],
  };

  const collection = {
    collectionName: name,
    async indexes() {
      return state.indexes.map((index) => ({ ...index }));
    },
    async countDocuments(filter = {}) {
      if (Object.keys(filter).length === 0) return counts.total;
      if (filter.pinned === true) return counts.pinned;
      if (filter.expireAt?.$lte && filter.pinned?.$ne === true) {
        return counts.expiredUnpinned;
      }
      if (Array.isArray(filter.$or)) return counts.withoutExpireAt;
      return 0;
    },
    async dropIndex(indexName) {
      state.dropCalls.push(indexName);
      state.indexes = state.indexes.filter((index) => index.name !== indexName);
    },
    async createIndex(keys, options = {}) {
      state.createCalls.push({ keys: { ...keys }, options: { ...options } });
      state.indexes.push({
        key: { ...keys },
        name: options.name || "expireAt_1",
        ...(options.expireAfterSeconds !== undefined
          ? { expireAfterSeconds: options.expireAfterSeconds }
          : {}),
        ...(options.partialFilterExpression
          ? {
              partialFilterExpression: {
                ...options.partialFilterExpression,
              },
            }
          : {}),
      });
      return options.name || "expireAt_1";
    },
  };

  return { collection, state };
}

describe("assessExpireAtIndex", () => {
  it("detecta índice correcto", () => {
    const result = assessExpireAtIndex({
      key: { expireAt: 1 },
      name: "expireAt_1",
      expireAfterSeconds: 0,
      partialFilterExpression: { pinned: false },
    });
    expect(result.status).toBe("correct");
    expect(result.action).toBe("none");
  });

  it("marca para reemplazo un índice plano sin TTL", () => {
    const result = assessExpireAtIndex({
      key: { expireAt: 1 },
      name: "expireAt_1",
      v: 2,
    });
    expect(result.status).toBe("needs_repair");
    expect(result.action).toBe("replace");
  });

  it("omite formas inesperadas", () => {
    const result = assessExpireAtIndex({
      key: { expireAt: 1, pinned: 1 },
      name: "expireAt_1_pinned_1",
    });
    expect(result.status).toBe("unexpected");
    expect(result.action).toBe("skip");
  });
});

describe("repairOriginDataTtlIndexes", () => {
  let tmpDir;
  let backupFile;
  let log;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-origin-ttl-"));
    backupFile = path.join(tmpDir, "origin-backup.dump");
    await fs.writeFile(backupFile, "mongodump-placeholder");
    log = vi.fn();
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("dry-run no modifica índices", async () => {
    const plain = createFakeCollection({
      name: "aisrawmessages",
      indexes: [{ key: { expireAt: 1 }, name: "expireAt_1", v: 2 }],
      counts: {
        total: 10,
        pinned: 2,
        expiredUnpinned: 3,
        withoutExpireAt: 2,
      },
    });

    const report = await repairOriginDataTtlIndexes({
      apply: false,
      targets: [{ name: plain.collection.collectionName, collection: plain.collection }],
      log,
    });

    expect(report.dryRun).toBe(true);
    expect(report.applied).toBe(false);
    expect(plain.state.dropCalls).toEqual([]);
    expect(plain.state.createCalls).toEqual([]);
    expect(report.collections[0].before.assessment.status).toBe("needs_repair");
    expect(report.collections[0].before.counts.expiredUnpinned).toBe(3);
  });

  it("rechaza apply sin archivo de backup", async () => {
    const plain = createFakeCollection({
      name: "aisrawmessages",
      indexes: [{ key: { expireAt: 1 }, name: "expireAt_1" }],
    });

    await expect(
      repairOriginDataTtlIndexes({
        apply: true,
        backupFile: "",
        targets: [
          { name: plain.collection.collectionName, collection: plain.collection },
        ],
        log,
      })
    ).rejects.toThrow(/ORIGIN_TTL_BACKUP_FILE/);

    await expect(
      assertOriginTtlBackupFile(path.join(tmpDir, "missing.dump"))
    ).rejects.toThrow(/no existe/);

    expect(plain.state.dropCalls).toEqual([]);
    expect(plain.state.createCalls).toEqual([]);
  });

  it("reemplaza el índice plano por el TTL con filtro parcial", async () => {
    const plain = createFakeCollection({
      name: "providerresponses",
      indexes: [
        { key: { _id: 1 }, name: "_id_" },
        { key: { expireAt: 1 }, name: "expireAt_1", v: 2 },
      ],
    });

    const report = await repairOriginDataTtlIndexes({
      apply: true,
      backupFile,
      targets: [
        { name: plain.collection.collectionName, collection: plain.collection },
      ],
      log,
    });

    expect(report.applied).toBe(true);
    expect(plain.state.dropCalls).toEqual(["expireAt_1"]);
    expect(plain.state.createCalls).toHaveLength(1);
    expect(plain.state.createCalls[0]).toEqual({
      keys: { expireAt: 1 },
      options: {
        name: EXPECTED_EXPIRE_AT_INDEX.name,
        expireAfterSeconds: 0,
        partialFilterExpression: { pinned: false },
      },
    });
    expect(report.collections[0].after.assessment.status).toBe("correct");
    expect(report.collections[0].after.currentIndex.expireAfterSeconds).toBe(0);
    expect(
      report.collections[0].after.currentIndex.partialFilterExpression
    ).toEqual({ pinned: false });
  });

  it("es idempotente si el índice ya es el esperado", async () => {
    const correct = createFakeCollection({
      name: "simulationruns",
      indexes: [
        {
          key: { expireAt: 1 },
          name: "expireAt_1",
          expireAfterSeconds: 0,
          partialFilterExpression: { pinned: false },
        },
      ],
    });

    const first = await repairOriginDataTtlIndexes({
      apply: true,
      backupFile,
      targets: [
        {
          name: correct.collection.collectionName,
          collection: correct.collection,
        },
      ],
      log,
    });
    const second = await repairOriginDataTtlIndexes({
      apply: true,
      backupFile,
      targets: [
        {
          name: correct.collection.collectionName,
          collection: correct.collection,
        },
      ],
      log,
    });

    expect(first.collections[0].change.changed).toBe(false);
    expect(second.collections[0].change.changed).toBe(false);
    expect(correct.state.dropCalls).toEqual([]);
    expect(correct.state.createCalls).toEqual([]);
  });

  it("cuenta documentos sin mutar la colección", async () => {
    const fake = createFakeCollection({
      name: "aissignalgaps",
      counts: {
        total: 8,
        pinned: 1,
        expiredUnpinned: 4,
        withoutExpireAt: 1,
      },
    });
    const counts = await countOriginCollectionDocs(fake.collection, new Date());
    expect(counts).toEqual({
      total: 8,
      pinned: 1,
      expiredUnpinned: 4,
      withoutExpireAt: 1,
    });
    expect(fake.state.dropCalls).toEqual([]);
    expect(fake.state.createCalls).toEqual([]);
  });
});
