import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/logger.js", () => ({
  logger: { warning: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("../../utils/custodyAudit.js", () => ({
  recordCustody: vi.fn(async () => ({ _id: "c1" })),
}));

vi.mock("../../DAO/models/mongoose/storedFiles.mongoose.js", () => ({
  StoredFilesMongoose: {
    findOne: vi.fn(() => ({ lean: async () => null })),
    findOneAndUpdate: vi.fn(async () => ({ _id: "sf1" })),
  },
}));

import { migrateLocalTreeToS3 } from "../../../scripts/migrateLocalToS3.js";
import { StoredFilesMongoose } from "../../DAO/models/mongoose/storedFiles.mongoose.js";
import { recordCustody } from "../../utils/custodyAudit.js";

describe("migrateLocalTreeToS3", () => {
  let root;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "sicen-mig-"));
    const dir = path.join(root, "carFineProves");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "a.jpg"), Buffer.from("abcd"));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
    vi.clearAllMocks();
  });

  it("dry-run no llama putObject", async () => {
    const driver = {
      putObject: vi.fn(),
      headObject: vi.fn(),
    };
    const totals = await migrateLocalTreeToS3({
      root,
      purposes: ["carFineProves"],
      driver,
      apply: false,
    });
    expect(totals.dryRun).toBe(true);
    expect(totals.scanned).toBe(1);
    expect(totals.uploaded).toBe(1);
    expect(driver.putObject).not.toHaveBeenCalled();
  });

  it("apply sube, verifica hash y registra custodia", async () => {
    const sha256 = createHash("sha256").update("abcd").digest("hex");
    const driver = {
      putObject: vi.fn(async ({ key }) => ({
        key,
        serverSideEncryption: "AES256",
        checksumSHA256: sha256,
      })),
      headObject: vi.fn(async () => ({
        exists: true,
        contentLength: 4,
        checksumSHA256: sha256,
      })),
    };
    const totals = await migrateLocalTreeToS3({
      root,
      purposes: ["carFineProves"],
      driver,
      apply: true,
    });
    expect(totals.failed).toBe(0);
    expect(totals.uploaded).toBe(1);
    expect(driver.putObject).toHaveBeenCalled();
    expect(StoredFilesMongoose.findOneAndUpdate).toHaveBeenCalled();
    expect(recordCustody).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "migrate",
        entityType: "storedFile",
        afterHash: sha256,
      })
    );
  });
});
