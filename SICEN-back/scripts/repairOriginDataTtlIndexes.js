import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { resolveMongoUri } from "../src/utils/db-connection.js";

export const ORIGIN_TTL_INDEX_NAME = "expireAt_1";

export const EXPECTED_EXPIRE_AT_INDEX = {
  key: { expireAt: 1 },
  name: ORIGIN_TTL_INDEX_NAME,
  expireAfterSeconds: 0,
  partialFilterExpression: { pinned: false },
};

export const ORIGIN_TTL_COLLECTION_NAMES = [
  "aisrawmessages",
  "aissignalgaps",
  "providerresponses",
  "simulationruns",
];

const MODEL_MODULES = [
  "../src/DAO/models/mongoose/aisRawMessages.mongoose.js",
  "../src/DAO/models/mongoose/aisSignalGaps.mongoose.js",
  "../src/DAO/models/mongoose/providerResponses.mongoose.js",
  "../src/DAO/models/mongoose/simulationRuns.mongoose.js",
];

function isPlainObject(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function sameKey(key) {
  if (!isPlainObject(key)) return false;
  const entries = Object.entries(key);
  return entries.length === 1 && entries[0][0] === "expireAt" && entries[0][1] === 1;
}

function samePartialFilter(partial) {
  if (!isPlainObject(partial)) return false;
  const entries = Object.entries(partial);
  return entries.length === 1 && entries[0][0] === "pinned" && entries[0][1] === false;
}

export function assessExpireAtIndex(index) {
  if (!index) {
    return {
      status: "missing",
      action: "create",
      reason: "No hay índice sobre expireAt.",
    };
  }

  if (!sameKey(index.key)) {
    return {
      status: "unexpected",
      action: "skip",
      reason: "La clave del índice no es exactamente { expireAt: 1 }.",
    };
  }

  const ttlSeconds = index.expireAfterSeconds;
  const hasExactTtl = ttlSeconds === 0;
  const hasPartial = samePartialFilter(index.partialFilterExpression);

  if (hasExactTtl && hasPartial) {
    return {
      status: "correct",
      action: "none",
      reason: "Índice TTL con filtro parcial esperado.",
    };
  }

  if (ttlSeconds !== undefined && ttlSeconds !== 0) {
    return {
      status: "unexpected",
      action: "skip",
      reason: `expireAfterSeconds inesperado: ${ttlSeconds}.`,
    };
  }

  return {
    status: "needs_repair",
    action: "replace",
    reason:
      "Falta expireAfterSeconds: 0 y/o partialFilterExpression { pinned: false }.",
  };
}

export function findExpireAtIndexes(indexes) {
  const list = Array.isArray(indexes) ? indexes : [];
  return list.filter(
    (index) =>
      index && (sameKey(index.key) || index.name === ORIGIN_TTL_INDEX_NAME)
  );
}

export async function countOriginCollectionDocs(collection, now = new Date()) {
  const [total, pinned, expiredUnpinned, withoutExpireAt] = await Promise.all([
    collection.countDocuments({}),
    collection.countDocuments({ pinned: true }),
    collection.countDocuments({
      expireAt: { $lte: now },
      pinned: { $ne: true },
    }),
    collection.countDocuments({
      $or: [{ expireAt: null }, { expireAt: { $exists: false } }],
    }),
  ]);

  return {
    total,
    pinned,
    expiredUnpinned,
    withoutExpireAt,
  };
}

async function isNonEmptyFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

async function isExistingFile(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function isValidMongodumpCollectionBson(bsonPath) {
  if (!(await isExistingFile(bsonPath))) {
    return false;
  }
  const stat = await fs.stat(bsonPath);
  if (stat.size > 0) {
    return true;
  }
  const metadataPath = bsonPath.replace(/\.bson$/i, ".metadata.json");
  return isNonEmptyFile(metadataPath);
}

async function findMongodumpCollectionBsonFiles(backupRoot) {
  const direct = {};
  let directComplete = true;
  for (const name of ORIGIN_TTL_COLLECTION_NAMES) {
    const candidate = path.join(backupRoot, `${name}.bson`);
    if (await isValidMongodumpCollectionBson(candidate)) {
      direct[name] = candidate;
    } else {
      directComplete = false;
      break;
    }
  }
  if (directComplete) {
    return direct;
  }

  let entries = [];
  try {
    entries = await fs.readdir(backupRoot, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const nested = {};
    let complete = true;
    for (const name of ORIGIN_TTL_COLLECTION_NAMES) {
      const candidate = path.join(backupRoot, entry.name, `${name}.bson`);
      if (await isValidMongodumpCollectionBson(candidate)) {
        nested[name] = candidate;
      } else {
        complete = false;
        break;
      }
    }
    if (complete) {
      return nested;
    }
  }

  return null;
}

export async function assertOriginTtlBackup(backupPath) {
  const rawPath = String(backupPath || "").trim();
  if (!rawPath) {
    throw new Error(
      "ORIGIN_TTL_BACKUP_FILE debe apuntar a un archive mongodump no vacío o a un directorio con el dump de las cuatro colecciones de origen."
    );
  }

  let stat;
  try {
    stat = await fs.stat(rawPath);
  } catch {
    throw new Error(
      `ORIGIN_TTL_BACKUP_FILE no existe o no es legible: ${rawPath}`
    );
  }

  const resolved = path.resolve(rawPath);

  if (stat.isFile()) {
    if (stat.size <= 0) {
      throw new Error(
        `ORIGIN_TTL_BACKUP_FILE es un archive vacío: ${resolved}`
      );
    }
    return {
      kind: "archive",
      path: resolved,
    };
  }

  if (stat.isDirectory()) {
    const collections = await findMongodumpCollectionBsonFiles(resolved);
    if (!collections) {
      throw new Error(
        `ORIGIN_TTL_BACKUP_FILE debe ser un directorio mongodump con .bson de: ${ORIGIN_TTL_COLLECTION_NAMES.join(", ")} (colección vacía: .bson de 0 bytes con su .metadata.json)`
      );
    }
    return {
      kind: "directory",
      path: resolved,
      collections,
    };
  }

  throw new Error(
    `ORIGIN_TTL_BACKUP_FILE debe ser un archivo archive o un directorio mongodump: ${resolved}`
  );
}

export async function connectForOriginTtlRepair(
  uri,
  mongooseApi = mongoose
) {
  mongooseApi.set("autoIndex", false);
  mongooseApi.set("autoCreate", false);
  await mongooseApi.connect(uri, {
    autoIndex: false,
    autoCreate: false,
  });
}

export async function loadOriginTtlTargets() {
  const modules = await Promise.all(
    MODEL_MODULES.map((modulePath) => import(modulePath))
  );
  const models = modules.map((module) => {
    const Model = Object.values(module)[0];
    Model.schema.set("autoIndex", false);
    return Model;
  });
  return models.map((Model) => ({
    name: Model.collection.collectionName,
    collection: Model.collection,
  }));
}

async function inspectTarget(target, now) {
  const indexes = await target.collection.indexes();
  const expireAtIndexes = findExpireAtIndexes(indexes);
  let assessment;
  let currentIndex = null;

  if (expireAtIndexes.length > 1) {
    assessment = {
      status: "unexpected",
      action: "skip",
      reason: `Hay ${expireAtIndexes.length} índices relacionados con expireAt.`,
    };
  } else {
    currentIndex = expireAtIndexes[0] || null;
    assessment = assessExpireAtIndex(currentIndex);
  }

  const counts = await countOriginCollectionDocs(target.collection, now);

  return {
    collection: target.name,
    currentIndex,
    assessment,
    counts,
    indexesSnapshot: indexes.map((index) => ({ ...index })),
  };
}

async function applyRepair(target, inspection) {
  const { assessment, currentIndex } = inspection;

  if (assessment.action === "none" || assessment.action === "skip") {
    return { changed: false, action: assessment.action };
  }

  if (assessment.action === "replace" && currentIndex) {
    const dropName = currentIndex.name || ORIGIN_TTL_INDEX_NAME;
    await target.collection.dropIndex(dropName);
  }

  await target.collection.createIndex(
    { ...EXPECTED_EXPIRE_AT_INDEX.key },
    {
      name: EXPECTED_EXPIRE_AT_INDEX.name,
      expireAfterSeconds: EXPECTED_EXPIRE_AT_INDEX.expireAfterSeconds,
      partialFilterExpression: {
        ...EXPECTED_EXPIRE_AT_INDEX.partialFilterExpression,
      },
    }
  );

  return { changed: true, action: assessment.action };
}

export async function repairOriginDataTtlIndexes({
  apply = process.env.ORIGIN_TTL_INDEX_APPLY === "true",
  backupFile = process.env.ORIGIN_TTL_BACKUP_FILE,
  targets = null,
  now = new Date(),
  log = console.log,
} = {}) {
  const activeTargets = targets || (await loadOriginTtlTargets());
  const report = {
    dryRun: !apply,
    applied: false,
    backup: null,
    collections: [],
  };

  if (apply) {
    report.backup = await assertOriginTtlBackup(backupFile);
  }

  for (const target of activeTargets) {
    const before = await inspectTarget(target, now);
    let change = { changed: false, action: before.assessment.action };

    if (apply) {
      change = await applyRepair(target, before);
    }

    const after = apply ? await inspectTarget(target, now) : before;

    const entry = {
      collection: target.name,
      before,
      change,
      after,
    };
    report.collections.push(entry);

    log(
      JSON.stringify(
        {
          collection: target.name,
          dryRun: !apply,
          assessment: before.assessment,
          currentIndex: before.currentIndex,
          counts: before.counts,
          change,
          ...(apply
            ? {
                resultingIndex: after.currentIndex,
                resultingCounts: after.counts,
                resultingAssessment: after.assessment,
              }
            : {}),
        },
        null,
        2
      )
    );
  }

  report.applied = apply;
  return report;
}

async function main() {
  const uri = resolveMongoUri();
  if (!uri) {
    throw new Error(
      "MongoDB sin configurar. Definí MONGO_URI (y credenciales si hace falta)."
    );
  }

  await connectForOriginTtlRepair(uri);
  try {
    const report = await repairOriginDataTtlIndexes();
    console.log(
      JSON.stringify(
        {
          dryRun: report.dryRun,
          applied: report.applied,
          backup: report.backup,
          collections: report.collections.map((entry) => ({
            collection: entry.collection,
            assessment: entry.before.assessment,
            change: entry.change,
            counts: entry.before.counts,
            ...(report.applied
              ? {
                  resultingAssessment: entry.after.assessment,
                  resultingIndex: entry.after.currentIndex,
                  resultingCounts: entry.after.counts,
                }
              : {}),
          })),
          hint: report.dryRun
            ? "Dry-run. Para aplicar: mongodump verificado (archive o directorio con las cuatro colecciones), ORIGIN_TTL_BACKUP_FILE=/ruta/al/backup ORIGIN_TTL_INDEX_APPLY=true npm run repair:origin-ttl-indexes"
            : "Índices revisados. El monitor TTL de MongoDB borra documentos expirados no fijados; este script no elimina documentos.",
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
