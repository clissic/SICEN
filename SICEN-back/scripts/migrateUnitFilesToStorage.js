import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { resolveMongoUri } from "../src/utils/db-connection.js";
import { fingerprintFile } from "../src/utils/evidenceHash.js";
import { StoredFilesMongoose } from "../src/DAO/models/mongoose/storedFiles.mongoose.js";
import {
  UNIT_PROCEDIMIENTOS_DIR,
  UNIT_PROCEDIMIENTOS_PURPOSE,
  ensureUnitProcedimientosDirSync,
} from "../src/utils/unitProcedimientoFiles.js";
import { webPathForPurposeLeaf } from "../src/services/storage/objectKey.js";
import {
  getUnitFilesLegacyRoots,
  UNIT_FILES_PROC_DIVISIONS,
} from "../src/services/unitFiles.service.js";
import {
  createStorageDriver,
  putEvidenceObject,
} from "../src/services/storage/storage.service.js";
import { randomUUID } from "node:crypto";

const APPLY = process.env.UNIT_FILES_MIGRATE_APPLY === "true";
const DRIVER = String(process.env.STORAGE_DRIVER || "local")
  .trim()
  .toLowerCase();

function fileKind(fileName) {
  const n = String(fileName || "").toLowerCase();
  if (n.endsWith(".pdf")) return "pdf";
  if (n.endsWith(".docx")) return "docx";
  if (n.endsWith(".doc")) return "doc";
  return null;
}

function mimeForKind(kind) {
  if (kind === "pdf") return "application/pdf";
  if (kind === "docx") {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (kind === "doc") return "application/msword";
  return "application/octet-stream";
}

function isTempOfficeLock(name) {
  return String(name || "").startsWith("~$");
}

async function listFilesRecursive(dir) {
  const out = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await listFilesRecursive(abs)));
    } else if (entry.isFile()) {
      out.push(abs);
    }
  }
  return out;
}

function parseUnitRelative(unitsRoot, absFile) {
  const rel = path.relative(unitsRoot, absFile).split(path.sep).join("/");
  const parts = rel.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const unitCode = String(parts[0] || "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{4,6}$/.test(unitCode)) return null;

  const division = parts[1];
  if (
    UNIT_FILES_PROC_DIVISIONS.has(division) &&
    parts[2] === "Procedimientos" &&
    parts.length >= 4
  ) {
    return {
      unitCode,
      division,
      relativePath: parts.slice(3).join("/"),
      originalName: parts[parts.length - 1],
    };
  }

  return {
    unitCode,
    division: "LEGACY",
    relativePath: parts.slice(1).join("/"),
    originalName: parts[parts.length - 1],
  };
}

export async function migrateUnitFilesToStorage({
  roots = getUnitFilesLegacyRoots(),
  apply = APPLY,
  storageDriverName = DRIVER,
  driver = null,
} = {}) {
  const totals = {
    scanned: 0,
    migrated: 0,
    skipped: 0,
    failed: 0,
    dryRun: !apply,
  };

  const activeDriver =
    driver ||
    (storageDriverName === "s3" ? createStorageDriver({ driver: "s3" }) : null);

  if (apply && storageDriverName !== "s3") {
    ensureUnitProcedimientosDirSync();
  }

  const seenMigratedFrom = new Set();

  for (const root of roots) {
    const files = await listFilesRecursive(root);
    for (const abs of files) {
      const baseName = path.basename(abs);
      if (isTempOfficeLock(baseName)) {
        totals.skipped += 1;
        continue;
      }
      const kind = fileKind(baseName);
      if (!kind) {
        totals.skipped += 1;
        continue;
      }

      const parsed = parseUnitRelative(root, abs);
      if (!parsed) {
        totals.skipped += 1;
        continue;
      }

      totals.scanned += 1;
      const migratedFrom = path.resolve(abs);

      if (seenMigratedFrom.has(migratedFrom)) {
        totals.skipped += 1;
        continue;
      }
      seenMigratedFrom.add(migratedFrom);

      try {
        const existing = await StoredFilesMongoose.findOne({
          purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
          migratedFrom,
          voidedAt: null,
        }).lean();
        if (existing) {
          totals.skipped += 1;
          continue;
        }

        const { sha256, sizeBytes } = await fingerprintFile(abs);
        const ext = path.extname(baseName).toLowerCase() || `.${kind}`;
        const leaf = `${randomUUID()}${ext}`;
        const mimeType = mimeForKind(kind);

        if (!apply) {
          totals.migrated += 1;
          continue;
        }

        let objectKey = `${UNIT_PROCEDIMIENTOS_PURPOSE}/${leaf}`;
        let webPath = webPathForPurposeLeaf(UNIT_PROCEDIMIENTOS_PURPOSE, leaf);
        let serverSideEncryption = "";
        let storageDriver = "local";

        if (storageDriverName === "s3") {
          const stored = await putEvidenceObject({
            purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
            userId: parsed.unitCode,
            filePath: abs,
            originalName: parsed.originalName,
            mimeType,
            sha256,
            sizeBytes,
            driver: activeDriver,
          });
          objectKey = stored.key;
          webPath = stored.webPath;
          storageDriver = "s3";
          serverSideEncryption = stored.putResult?.serverSideEncryption || "";
        } else {
          const dest = path.join(UNIT_PROCEDIMIENTOS_DIR, leaf);
          await fs.mkdir(UNIT_PROCEDIMIENTOS_DIR, { recursive: true });
          await fs.copyFile(abs, dest);
        }

        await StoredFilesMongoose.create({
          purpose: UNIT_PROCEDIMIENTOS_PURPOSE,
          objectKey,
          leaf: path.basename(objectKey),
          webPath,
          originalName: parsed.originalName,
          mimeType,
          sizeBytes,
          sha256,
          ownerUserId: "",
          ownerEmail: "",
          unitCode: parsed.unitCode,
          division: parsed.division,
          relativePath: parsed.relativePath,
          storageDriver,
          serverSideEncryption,
          migratedAt: new Date(),
          migratedFrom,
        });

        totals.migrated += 1;
      } catch (e) {
        totals.failed += 1;
        console.error(`[migrateUnitFiles] fail ${abs}: ${e.message}`);
      }
    }
  }

  return totals;
}

async function main() {
  const uri = resolveMongoUri();
  await mongoose.connect(uri);
  try {
    const totals = await migrateUnitFilesToStorage();
    console.log(
      JSON.stringify(
        {
          ...totals,
          hint: totals.dryRun
            ? "Dry-run. Para aplicar: UNIT_FILES_MIGRATE_APPLY=true npm run migrate:unit-files"
            : "Migración aplicada. Reinicie el back si hace falta y verifique /api/unit-files.",
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
