import { createHash } from "node:crypto";
import {
  CUSTODY_ACTIONS,
  CUSTODY_ENTITY_TYPES,
  CUSTODY_GENESIS_SEED,
} from "../constants/custody.js";
import { CustodyAuditLogMongoose } from "../DAO/models/mongoose/custodyAuditLog.mongoose.js";
import { logger } from "./logger.js";

export { CUSTODY_ACTIONS, CUSTODY_ENTITY_TYPES };

export const CUSTODY_GENESIS_HASH = createHash("sha256")
  .update(CUSTODY_GENESIS_SEED)
  .digest("hex");

const MAX_RETRIES = 8;

function stableValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) {
      const next = value[key];
      if (next === undefined) continue;
      out[key] = stableValue(next);
    }
    return out;
  }
  return value;
}

export function canonicalizeCustodyPayload(payload) {
  return JSON.stringify(stableValue(payload));
}

export function hashCustodyPayload(payload) {
  return createHash("sha256")
    .update(canonicalizeCustodyPayload(payload))
    .digest("hex");
}

export function buildCustodyEntryHash({
  sequence,
  prevEntryHash,
  at,
  actorEmail,
  actorRole,
  actorUserId,
  action,
  entityType,
  entityId,
  evidenceUrl,
  beforeHash,
  afterHash,
  ip,
  userAgent,
}) {
  return hashCustodyPayload({
    sequence,
    prevEntryHash,
    at,
    actorEmail,
    actorRole,
    actorUserId,
    action,
    entityType,
    entityId,
    evidenceUrl,
    beforeHash,
    afterHash,
    ip,
    userAgent,
  });
}

export function custodyActorFromUser(user) {
  return {
    actorEmail: String(user?.email ?? ""),
    actorRole: String(user?.role ?? ""),
    actorUserId: user?._id != null ? String(user._id) : "",
  };
}

export function custodyRequestMeta(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  const forwardedIp =
    typeof forwarded === "string" ? forwarded.split(",")[0].trim() : "";
  return {
    ip: String(req?.ip || forwardedIp || "").slice(0, 128),
    userAgent: String(req?.headers?.["user-agent"] || "").slice(0, 500),
  };
}

function assertAction(action) {
  if (!CUSTODY_ACTIONS.includes(action)) {
    throw new Error(`Acción de custodia no válida: ${action}`);
  }
}

function assertEntityType(entityType) {
  if (!CUSTODY_ENTITY_TYPES.includes(entityType)) {
    throw new Error(`Tipo de entidad de custodia no válido: ${entityType}`);
  }
}

export async function appendCustodyEntry({
  action,
  entityType,
  entityId,
  evidenceUrl = "",
  beforeHash = "",
  afterHash = "",
  actorEmail = "",
  actorRole = "",
  actorUserId = "",
  ip = "",
  userAgent = "",
  at = new Date(),
}) {
  assertAction(action);
  assertEntityType(entityType);
  const entityKey = String(entityId ?? "").trim();
  if (!entityKey) {
    throw new Error("entityId es obligatorio para el registro de custodia.");
  }

  let lastError = null;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const last = await CustodyAuditLogMongoose.findOne()
      .sort({ sequence: -1 })
      .select({ sequence: 1, entryHash: 1 })
      .lean()
      .exec();
    const sequence = (last?.sequence ?? 0) + 1;
    const prevEntryHash = last?.entryHash || CUSTODY_GENESIS_HASH;
    const occurredAt = at instanceof Date ? at : new Date(at);
    const fields = {
      sequence,
      prevEntryHash,
      at: occurredAt,
      actorEmail: String(actorEmail ?? ""),
      actorRole: String(actorRole ?? ""),
      actorUserId: String(actorUserId ?? ""),
      action,
      entityType,
      entityId: entityKey,
      evidenceUrl: String(evidenceUrl ?? ""),
      beforeHash: String(beforeHash ?? "").toLowerCase(),
      afterHash: String(afterHash ?? "").toLowerCase(),
      ip: String(ip ?? ""),
      userAgent: String(userAgent ?? ""),
    };
    const entryHash = buildCustodyEntryHash(fields);
    try {
      const created = await CustodyAuditLogMongoose.create({
        ...fields,
        entryHash,
      });
      return typeof created.toObject === "function"
        ? created.toObject()
        : created;
    } catch (error) {
      lastError = error;
      if (error?.code === 11000) continue;
      throw error;
    }
  }
  throw lastError || new Error("No se pudo anexar la entrada de custodia.");
}

export async function recordCustody(entry) {
  try {
    return await appendCustodyEntry(entry);
  } catch (error) {
    logger.error(
      "No se pudo registrar la custodia: " + (error?.message || error)
    );
    return null;
  }
}

export async function recordCustodyFromReq(req, partial) {
  return recordCustody({
    ...custodyActorFromUser(req?.user),
    ...custodyRequestMeta(req),
    ...partial,
  });
}

export function verifyCustodyChainEntries(entries) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) {
    return { ok: true, checked: 0, brokenAt: null, reason: null };
  }

  for (let index = 0; index < list.length; index++) {
    const entry = list[index];
    const expectedSequence = index + 1;
    if (Number(entry.sequence) !== expectedSequence) {
      return {
        ok: false,
        checked: index,
        brokenAt: expectedSequence,
        reason: "sequence",
      };
    }
    const expectedPrev =
      index === 0 ? CUSTODY_GENESIS_HASH : list[index - 1].entryHash;
    if (String(entry.prevEntryHash) !== String(expectedPrev)) {
      return {
        ok: false,
        checked: index,
        brokenAt: expectedSequence,
        reason: "prevEntryHash",
      };
    }
    const expectedHash = buildCustodyEntryHash({
      sequence: entry.sequence,
      prevEntryHash: entry.prevEntryHash,
      at: entry.at,
      actorEmail: entry.actorEmail,
      actorRole: entry.actorRole,
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      evidenceUrl: entry.evidenceUrl,
      beforeHash: entry.beforeHash,
      afterHash: entry.afterHash,
      ip: entry.ip,
      userAgent: entry.userAgent,
    });
    if (String(entry.entryHash) !== expectedHash) {
      return {
        ok: false,
        checked: index,
        brokenAt: expectedSequence,
        reason: "entryHash",
      };
    }
  }

  return { ok: true, checked: list.length, brokenAt: null, reason: null };
}

export async function loadCustodyChain({ limit } = {}) {
  const query = CustodyAuditLogMongoose.find().sort({ sequence: 1 });
  if (Number.isInteger(limit) && limit > 0) query.limit(limit);
  return query.lean().exec();
}

export async function verifyCustodyChain() {
  const entries = await loadCustodyChain();
  return { ...verifyCustodyChainEntries(entries), total: entries.length };
}

export async function listCustodyForEntity(entityType, entityId) {
  assertEntityType(entityType);
  const id = String(entityId ?? "").trim();
  if (!id) return [];
  return CustodyAuditLogMongoose.find({ entityType, entityId: id })
    .sort({ sequence: 1 })
    .lean()
    .exec();
}

export async function getCustodyEntitySummary(entityType, entityId) {
  const entries = await listCustodyForEntity(entityType, entityId);
  const chain = await verifyCustodyChain();
  return {
    entityType,
    entityId: String(entityId ?? ""),
    entries,
    chainIntact: chain.ok,
    chain: {
      ok: chain.ok,
      total: chain.total,
      brokenAt: chain.brokenAt,
      reason: chain.reason,
    },
  };
}
