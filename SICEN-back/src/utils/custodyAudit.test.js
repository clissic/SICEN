import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const state = { entries: [] };
  const findChain = (docs, { single = false } = {}) => {
    const q = {
      _docs: docs,
      sort(spec) {
        if (spec?.sequence === -1) {
          this._docs = [...this._docs].sort((a, b) => b.sequence - a.sequence);
        } else if (spec?.sequence === 1) {
          this._docs = [...this._docs].sort((a, b) => a.sequence - b.sequence);
        }
        return this;
      },
      select() {
        return this;
      },
      limit(n) {
        this._docs = this._docs.slice(0, n);
        return this;
      },
      lean() {
        return this;
      },
      exec: async function exec() {
        if (single) return this._docs[0] || null;
        return this._docs;
      },
    };
    return q;
  };
  return {
    state,
    findOne: vi.fn(() => findChain([...state.entries], { single: true })),
    find: vi.fn((filter = {}) => {
      let docs = [...state.entries];
      if (filter.entityType) {
        docs = docs.filter((e) => e.entityType === filter.entityType);
      }
      if (filter.entityId) {
        docs = docs.filter((e) => e.entityId === filter.entityId);
      }
      return findChain(docs);
    }),
    create: vi.fn(async (doc) => {
      if (state.entries.some((e) => e.sequence === doc.sequence)) {
        const err = new Error("duplicate");
        err.code = 11000;
        throw err;
      }
      state.entries.push({ ...doc });
      return {
        ...doc,
        toObject() {
          return { ...doc };
        },
      };
    }),
  };
});

vi.mock("../DAO/models/mongoose/custodyAuditLog.mongoose.js", () => ({
  CustodyAuditLogMongoose: {
    findOne: mocks.findOne,
    find: mocks.find,
    create: mocks.create,
  },
}));

vi.mock("./logger.js", () => ({
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), warning: vi.fn() },
}));

import {
  CUSTODY_GENESIS_HASH,
  appendCustodyEntry,
  buildCustodyEntryHash,
  canonicalizeCustodyPayload,
  hashCustodyPayload,
  recordCustody,
  verifyCustodyChain,
  verifyCustodyChainEntries,
  listCustodyForEntity,
} from "./custodyAudit.js";

describe("custodyAudit hashing", () => {
  it("usa SHA-256 hex de 64 caracteres", () => {
    const hash = hashCustodyPayload({ a: 1 });
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toBe(
      createHash("sha256")
        .update(canonicalizeCustodyPayload({ a: 1 }))
        .digest("hex")
    );
  });

  it("el génesis es estable", () => {
    expect(CUSTODY_GENESIS_HASH).toMatch(/^[a-f0-9]{64}$/);
    expect(CUSTODY_GENESIS_HASH).toBe(
      createHash("sha256").update("SICEN-CUSTODY-GENESIS-V1").digest("hex")
    );
  });

  it("el orden de claves no cambia el hash", () => {
    expect(hashCustodyPayload({ b: 2, a: 1 })).toBe(
      hashCustodyPayload({ a: 1, b: 2 })
    );
  });
});

describe("appendCustodyEntry y verifyCustodyChain", () => {
  beforeEach(() => {
    mocks.state.entries = [];
    mocks.create.mockClear();
    mocks.findOne.mockClear();
    mocks.find.mockClear();
  });

  it("encadena prevEntryHash con el hash de la entrada anterior", async () => {
    const first = await appendCustodyEntry({
      action: "upload",
      entityType: "carFine",
      entityId: "100",
      afterHash: "a".repeat(64),
      actorEmail: "a@example.com",
      actorRole: "admin",
      actorUserId: "1",
      ip: "127.0.0.1",
      userAgent: "vitest",
      at: new Date("2026-01-01T12:00:00.000Z"),
    });
    expect(first.sequence).toBe(1);
    expect(first.prevEntryHash).toBe(CUSTODY_GENESIS_HASH);
    expect(first.entryHash).toBe(
      buildCustodyEntryHash({
        sequence: 1,
        prevEntryHash: CUSTODY_GENESIS_HASH,
        at: first.at,
        actorEmail: "a@example.com",
        actorRole: "admin",
        actorUserId: "1",
        action: "upload",
        entityType: "carFine",
        entityId: "100",
        evidenceUrl: "",
        beforeHash: "",
        afterHash: "a".repeat(64),
        ip: "127.0.0.1",
        userAgent: "vitest",
      })
    );

    const second = await appendCustodyEntry({
      action: "view",
      entityType: "carFine",
      entityId: "100",
      actorEmail: "b@example.com",
      actorRole: "contable",
      at: new Date("2026-01-01T13:00:00.000Z"),
    });
    expect(second.sequence).toBe(2);
    expect(second.prevEntryHash).toBe(first.entryHash);

    const verification = await verifyCustodyChain();
    expect(verification).toEqual({
      ok: true,
      checked: 2,
      brokenAt: null,
      reason: null,
      total: 2,
    });
  });

  it("detecta manipulación del entryHash", async () => {
    await appendCustodyEntry({
      action: "edit",
      entityType: "vesselInspection",
      entityId: "abc",
      at: new Date("2026-02-01T00:00:00.000Z"),
    });
    mocks.state.entries[0].entryHash = "f".repeat(64);
    const result = verifyCustodyChainEntries(mocks.state.entries);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("entryHash");
    expect(result.brokenAt).toBe(1);
  });

  it("detecta rotura del enlace prevEntryHash", async () => {
    await appendCustodyEntry({
      action: "create",
      entityType: "shipFine",
      entityId: "9",
      at: new Date("2026-02-02T00:00:00.000Z"),
    });
    await appendCustodyEntry({
      action: "void",
      entityType: "shipFine",
      entityId: "9",
      at: new Date("2026-02-02T01:00:00.000Z"),
    });
    mocks.state.entries[1].prevEntryHash = "0".repeat(64);
    const result = verifyCustodyChainEntries(mocks.state.entries);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe("prevEntryHash");
  });

  it("recordCustody no propaga errores", async () => {
    mocks.create.mockRejectedValueOnce(new Error("db down"));
    const result = await recordCustody({
      action: "download",
      entityType: "evidenceFile",
      entityId: "x.jpg",
    });
    expect(result).toBeNull();
  });

  it("listCustodyForEntity filtra por entidad", async () => {
    await appendCustodyEntry({
      action: "upload",
      entityType: "carFine",
      entityId: "1",
      at: new Date("2026-03-01T00:00:00.000Z"),
    });
    await appendCustodyEntry({
      action: "upload",
      entityType: "carFine",
      entityId: "2",
      at: new Date("2026-03-01T01:00:00.000Z"),
    });
    const onlyOne = await listCustodyForEntity("carFine", "1");
    expect(onlyOne).toHaveLength(1);
    expect(onlyOne[0].entityId).toBe("1");
  });

  it("rechaza action o entityType inválidos", async () => {
    await expect(
      appendCustodyEntry({
        action: "hack",
        entityType: "carFine",
        entityId: "1",
      })
    ).rejects.toThrow(/Acción/);
    await expect(
      appendCustodyEntry({
        action: "view",
        entityType: "unknown",
        entityId: "1",
      })
    ).rejects.toThrow(/Tipo/);
  });
});
