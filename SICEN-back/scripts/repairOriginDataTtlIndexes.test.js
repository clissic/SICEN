import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  assessExpireAtIndex,
  assertOriginTtlBackup,
  connectForOriginTtlRepair,
  countOriginCollectionDocs,
  EXPECTED_EXPIRE_AT_INDEX,
  ORIGIN_TTL_COLLECTION_NAMES,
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

async function writeMongodumpDirectory(
  root,
  { nestedDb = null, omit = [], emptyCollections = [] } = {}
) {
  const base = nestedDb ? path.join(root, nestedDb) : root;
  await fs.mkdir(base, { recursive: true });
  for (const name of ORIGIN_TTL_COLLECTION_NAMES) {
    if (omit.includes(name)) continue;
    const bsonPath = path.join(base, `${name}.bson`);
    if (emptyCollections.includes(name)) {
      await fs.writeFile(bsonPath, "");
    } else {
      await fs.writeFile(bsonPath, `${name}-bson`);
    }
    await fs.writeFile(
      path.join(base, `${name}.metadata.json`),
      JSON.stringify({ collectionName: name, type: "collection" })
    );
  }
  return base;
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

describe("connectForOriginTtlRepair", () => {
  it("desactiva autoIndex y autoCreate antes de conectar", async () => {
    const callOrder = [];
    const mongooseApi = {
      set: vi.fn((key, value) => {
        callOrder.push(["set", key, value]);
      }),
      connect: vi.fn(async (uri, options) => {
        callOrder.push(["connect", uri, options]);
      }),
    };

    await connectForOriginTtlRepair("mongodb://127.0.0.1:27017/test", mongooseApi);

    expect(mongooseApi.set).toHaveBeenCalledWith("autoIndex", false);
    expect(mongooseApi.set).toHaveBeenCalledWith("autoCreate", false);
    expect(mongooseApi.connect).toHaveBeenCalledWith(
      "mongodb://127.0.0.1:27017/test",
      { autoIndex: false, autoCreate: false }
    );
    expect(callOrder[0]).toEqual(["set", "autoIndex", false]);
    expect(callOrder[1]).toEqual(["set", "autoCreate", false]);
    expect(callOrder[2][0]).toBe("connect");
  });
});

describe("assertOriginTtlBackup", () => {
  let tmpDir;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-origin-ttl-bak-"));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("acepta un archive mongodump no vacío", async () => {
    const archivePath = path.join(tmpDir, "origin.archive");
    await fs.writeFile(archivePath, "mongodump-archive-bytes");
    const result = await assertOriginTtlBackup(archivePath);
    expect(result.kind).toBe("archive");
    expect(result.path).toBe(path.resolve(archivePath));
  });

  it("acepta un directorio mongodump con las cuatro colecciones", async () => {
    const dumpRoot = path.join(tmpDir, "dump");
    await writeMongodumpDirectory(dumpRoot, { nestedDb: "SIGMU_DB" });
    const result = await assertOriginTtlBackup(dumpRoot);
    expect(result.kind).toBe("directory");
    expect(result.path).toBe(path.resolve(dumpRoot));
    for (const name of ORIGIN_TTL_COLLECTION_NAMES) {
      expect(result.collections[name]).toMatch(new RegExp(`${name}\\.bson$`));
    }
  });

  it("acepta .bson directamente bajo el directorio indicado", async () => {
    const dumpRoot = path.join(tmpDir, "flat-dump");
    await writeMongodumpDirectory(dumpRoot);
    const result = await assertOriginTtlBackup(dumpRoot);
    expect(result.kind).toBe("directory");
    expect(Object.keys(result.collections).sort()).toEqual(
      [...ORIGIN_TTL_COLLECTION_NAMES].sort()
    );
  });

  it("acepta colección vacía con .bson de 0 bytes y su .metadata.json", async () => {
    const dumpRoot = path.join(tmpDir, "dump-empty-sim");
    await writeMongodumpDirectory(dumpRoot, {
      nestedDb: "SIGMU_DB",
      emptyCollections: ["simulationruns"],
    });
    const bsonPath = path.join(
      dumpRoot,
      "SIGMU_DB",
      "simulationruns.bson"
    );
    const metaPath = path.join(
      dumpRoot,
      "SIGMU_DB",
      "simulationruns.metadata.json"
    );
    expect((await fs.stat(bsonPath)).size).toBe(0);
    expect((await fs.stat(metaPath)).size).toBeGreaterThan(0);

    const result = await assertOriginTtlBackup(dumpRoot);
    expect(result.kind).toBe("directory");
    expect(result.collections.simulationruns).toBe(path.resolve(bsonPath));
  });

  it("rechaza archive vacío, directorio vacío o incompleto", async () => {
    await expect(assertOriginTtlBackup("")).rejects.toThrow(
      /ORIGIN_TTL_BACKUP_FILE/
    );

    const emptyArchive = path.join(tmpDir, "empty.archive");
    await fs.writeFile(emptyArchive, "");
    await expect(assertOriginTtlBackup(emptyArchive)).rejects.toThrow(/vacío/);

    const emptyDir = path.join(tmpDir, "empty-dir");
    await fs.mkdir(emptyDir);
    await expect(assertOriginTtlBackup(emptyDir)).rejects.toThrow(
      /cuatro colecciones|aisrawmessages/
    );

    const incomplete = path.join(tmpDir, "incomplete");
    await writeMongodumpDirectory(incomplete, {
      nestedDb: "SIGMU_DB",
      omit: ["simulationruns"],
    });
    await expect(assertOriginTtlBackup(incomplete)).rejects.toThrow(
      /simulationruns|aisrawmessages/
    );

    const zeroWithoutMeta = path.join(tmpDir, "zero-no-meta");
    await writeMongodumpDirectory(zeroWithoutMeta, {
      nestedDb: "SIGMU_DB",
      emptyCollections: ["simulationruns"],
    });
    await fs.rm(
      path.join(zeroWithoutMeta, "SIGMU_DB", "simulationruns.metadata.json")
    );
    await expect(assertOriginTtlBackup(zeroWithoutMeta)).rejects.toThrow(
      /simulationruns|aisrawmessages|\.bson/
    );

    await expect(
      assertOriginTtlBackup(path.join(tmpDir, "missing"))
    ).rejects.toThrow(/no existe/);
  });
});

describe("repairOriginDataTtlIndexes", () => {
  let tmpDir;
  let backupFile;
  let log;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-origin-ttl-"));
    backupFile = path.join(tmpDir, "origin-backup.archive");
    await fs.writeFile(backupFile, "mongodump-placeholder");
    log = vi.fn();
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("dry-run no modifica índices ni llama drop/create", async () => {
    const initialIndexes = [
      { key: { _id: 1 }, name: "_id_" },
      { key: { expireAt: 1 }, name: "expireAt_1", v: 2 },
    ];
    const plain = createFakeCollection({
      name: "aisrawmessages",
      indexes: initialIndexes,
      counts: {
        total: 10,
        pinned: 2,
        expiredUnpinned: 3,
        withoutExpireAt: 2,
      },
    });

    const report = await repairOriginDataTtlIndexes({
      apply: false,
      targets: [
        { name: plain.collection.collectionName, collection: plain.collection },
      ],
      log,
    });

    expect(report.dryRun).toBe(true);
    expect(report.applied).toBe(false);
    expect(plain.state.dropCalls).toEqual([]);
    expect(plain.state.createCalls).toEqual([]);
    expect(plain.state.indexes).toEqual(initialIndexes);
    expect(report.collections[0].before.indexesSnapshot).toEqual(initialIndexes);
    expect(report.collections[0].after.indexesSnapshot).toEqual(initialIndexes);
    expect(report.collections[0].change.changed).toBe(false);
  });

  it("rechaza apply sin backup válido", async () => {
    const plain = createFakeCollection({
      name: "aisrawmessages",
      indexes: [{ key: { expireAt: 1 }, name: "expireAt_1" }],
    });

    await expect(
      repairOriginDataTtlIndexes({
        apply: true,
        backupFile: "",
        targets: [
          {
            name: plain.collection.collectionName,
            collection: plain.collection,
          },
        ],
        log,
      })
    ).rejects.toThrow(/ORIGIN_TTL_BACKUP_FILE/);

    expect(plain.state.dropCalls).toEqual([]);
    expect(plain.state.createCalls).toEqual([]);
  });

  it("acepta directorio mongodump al aplicar", async () => {
    const dumpRoot = path.join(tmpDir, "dump");
    await writeMongodumpDirectory(dumpRoot, { nestedDb: "SIGMU_DB" });
    const plain = createFakeCollection({
      name: "aisrawmessages",
      indexes: [{ key: { expireAt: 1 }, name: "expireAt_1", v: 2 }],
    });

    const report = await repairOriginDataTtlIndexes({
      apply: true,
      backupFile: dumpRoot,
      targets: [
        { name: plain.collection.collectionName, collection: plain.collection },
      ],
      log,
    });

    expect(report.backup.kind).toBe("directory");
    expect(report.applied).toBe(true);
    expect(plain.state.createCalls).toHaveLength(1);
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
    expect(report.backup.kind).toBe("archive");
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
