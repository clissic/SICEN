import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

vi.mock("../src/DAO/models/mongoose/storedFiles.mongoose.js", () => ({
  StoredFilesMongoose: {
    findOne: vi.fn(() => ({ lean: vi.fn().mockResolvedValue(null) })),
    create: vi.fn(),
  },
}));

vi.mock("../src/services/storage/storage.service.js", () => ({
  createStorageDriver: vi.fn(),
  putEvidenceObject: vi.fn(),
}));

import { StoredFilesMongoose } from "../src/DAO/models/mongoose/storedFiles.mongoose.js";
import { migrateUnitFilesToStorage } from "./migrateUnitFilesToStorage.js";

describe("migrateUnitFilesToStorage", () => {
  let tmpRoot;

  beforeEach(async () => {
    vi.clearAllMocks();
    tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-unit-mig-"));
    const procDir = path.join(tmpRoot, "PREMO", "DIV-I", "Procedimientos");
    await fs.mkdir(procDir, { recursive: true });
    await fs.writeFile(path.join(procDir, "demo.pdf"), "%PDF-1.4 demo");
    StoredFilesMongoose.findOne.mockImplementation(() => ({
      lean: vi.fn().mockResolvedValue(null),
    }));
    StoredFilesMongoose.create.mockResolvedValue({});
  });

  afterEach(async () => {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  });

  it("dry-run cuenta archivos sin crear registros", async () => {
    const totals = await migrateUnitFilesToStorage({
      roots: [tmpRoot],
      apply: false,
      storageDriverName: "local",
    });
    expect(totals.dryRun).toBe(true);
    expect(totals.scanned).toBe(1);
    expect(totals.migrated).toBe(1);
    expect(StoredFilesMongoose.create).not.toHaveBeenCalled();
  });

  it("es idempotente: omite si migratedFrom ya existe", async () => {
    StoredFilesMongoose.findOne.mockImplementation(() => ({
      lean: vi.fn().mockResolvedValue({
        migratedFrom: "x",
        storageDriver: "local",
      }),
    }));
    const totals = await migrateUnitFilesToStorage({
      roots: [tmpRoot],
      apply: true,
      storageDriverName: "local",
    });
    expect(totals.skipped).toBeGreaterThanOrEqual(1);
    expect(StoredFilesMongoose.create).not.toHaveBeenCalled();
  });
});
