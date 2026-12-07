import env from "../config/env.config.js";
import { AisRawMessageMongoose } from "../DAO/models/mongoose/aisRawMessages.mongoose.js";
import { AisSignalGapMongoose } from "../DAO/models/mongoose/aisSignalGaps.mongoose.js";
import { ProviderResponseMongoose } from "../DAO/models/mongoose/providerResponses.mongoose.js";
import { SimulationRunMongoose } from "../DAO/models/mongoose/simulationRuns.mongoose.js";
import { computeExpireAt, sha256Hex, sha256OfJson } from "../utils/originHash.js";
import { logger } from "../utils/logger.js";

const queues = {
  ais: [],
  gaps: [],
  providers: [],
  simulations: [],
};

const timers = {
  ais: null,
  gaps: null,
  providers: null,
  simulations: null,
};

const lastSeenByMmsi = new Map();

function enabled() {
  return Boolean(env.originDataEnabled);
}

function batchSize() {
  return Number(env.originBatchSize) || 50;
}

function flushMs() {
  return Number(env.originFlushMs) || 2000;
}

function schedule(kind, flusher) {
  if (timers[kind]) return;
  timers[kind] = setTimeout(() => {
    timers[kind] = null;
    void flusher();
  }, flushMs());
  if (typeof timers[kind].unref === "function") timers[kind].unref();
}

async function flushQueue(kind, Model, docs) {
  if (!docs.length) return;
  const batch = docs.splice(0, docs.length);
  try {
    await Model.insertMany(batch, { ordered: false });
  } catch (error) {
    logger.error(
      `originDataWriter.${kind}: no se pudo guardar (${batch.length}): ${
        error?.message || error
      }`
    );
  }
}

async function flushAis() {
  await flushQueue("ais", AisRawMessageMongoose, queues.ais);
}

async function flushGaps() {
  await flushQueue("gaps", AisSignalGapMongoose, queues.gaps);
}

async function flushProviders() {
  await flushQueue("providers", ProviderResponseMongoose, queues.providers);
}

async function flushSimulations() {
  const docs = queues.simulations.splice(0, queues.simulations.length);
  for (const doc of docs) {
    try {
      await SimulationRunMongoose.findOneAndUpdate(
        { jobId: doc.jobId },
        { $setOnInsert: doc },
        { upsert: true, returnDocument: "after" }
      );
    } catch (error) {
      logger.error(
        `originDataWriter.simulations: ${error?.message || error}`
      );
    }
  }
}

function enqueue(kind, doc, flusher) {
  if (!enabled()) return;
  queues[kind].push(doc);
  if (queues[kind].length >= batchSize()) {
    void flusher();
    return;
  }
  schedule(kind, flusher);
}

function noteGapIfNeeded({ mmsi, source, receivedAt, messageTime }) {
  if (!mmsi) return;
  const now =
    receivedAt instanceof Date ? receivedAt.getTime() : Date.now();
  const thresholdMin = Number(env.aisSignalGapMinutes) || 15;
  const thresholdMs = thresholdMin * 60_000;
  const prev = lastSeenByMmsi.get(mmsi);
  lastSeenByMmsi.set(mmsi, {
    at: now,
    source: String(source || ""),
    messageTime: messageTime || null,
  });
  if (!prev?.at) return;
  const delta = now - prev.at;
  if (delta < thresholdMs) return;
  const gapStartedAt = new Date(prev.at);
  const gapEndedAt = new Date(now);
  enqueue(
    "gaps",
    {
      mmsi: String(mmsi),
      gapStartedAt,
      gapEndedAt,
      gapMinutes: Math.round(delta / 60_000),
      thresholdMinutes: thresholdMin,
      beforeSource: String(prev.source || ""),
      afterSource: String(source || ""),
      receivedAt: gapEndedAt,
      pinned: false,
      expireAt: computeExpireAt(gapEndedAt, env.aisRawTtlDays),
    },
    flushGaps
  );
}

export function enqueueAisRawMessage({
  source,
  raw,
  mmsi = "",
  messageTime = null,
  receivedAt = new Date(),
}) {
  if (!enabled()) return;
  const rawText = typeof raw === "string" ? raw : String(raw ?? "");
  if (!rawText) return;
  const mmsiStr = mmsi != null && mmsi !== "" ? String(mmsi).trim() : "";
  const received =
    receivedAt instanceof Date ? receivedAt : new Date(receivedAt);
  noteGapIfNeeded({
    mmsi: mmsiStr,
    source,
    receivedAt: received,
    messageTime,
  });
  enqueue(
    "ais",
    {
      source,
      raw: rawText,
      rawSha256: sha256Hex(rawText),
      mmsi: mmsiStr,
      messageTime:
        messageTime instanceof Date
          ? messageTime
          : messageTime
            ? new Date(messageTime)
            : null,
      receivedAt: received,
      pinned: false,
      expireAt: computeExpireAt(received, env.aisRawTtlDays),
    },
    flushAis
  );
}

export function enqueueProviderResponse({
  provider,
  endpoint,
  params = {},
  raw,
  linkedKind = "",
  linkedId = "",
  receivedAt = new Date(),
}) {
  if (!enabled()) return;
  const rawText =
    typeof raw === "string" ? raw : JSON.stringify(raw ?? null);
  if (!rawText) return;
  const received =
    receivedAt instanceof Date ? receivedAt : new Date(receivedAt);
  enqueue(
    "providers",
    {
      provider,
      endpoint: String(endpoint || "").slice(0, 500),
      params: sanitizeParams(params),
      raw: rawText,
      rawSha256: sha256Hex(rawText),
      linkedKind: String(linkedKind || ""),
      linkedId: String(linkedId || ""),
      receivedAt: received,
      pinned: false,
      expireAt: computeExpireAt(received, env.providerResponseTtlDays),
    },
    flushProviders
  );
}

function sanitizeParams(params) {
  if (!params || typeof params !== "object") return {};
  const out = {};
  for (const [key, value] of Object.entries(params)) {
    const lower = String(key).toLowerCase();
    if (
      lower.includes("key") ||
      lower.includes("token") ||
      lower.includes("secret") ||
      lower.includes("authorization") ||
      lower.includes("password")
    ) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

export function enqueueSimulationRun(doc) {
  if (!enabled()) return;
  const completedAt =
    doc.completedAt instanceof Date ? doc.completedAt : new Date();
  const result = doc.result ?? null;
  enqueue(
    "simulations",
    {
      kind: doc.kind,
      jobId: String(doc.jobId),
      input: doc.input ?? {},
      result,
      resultSha256: result == null ? "" : sha256OfJson(result),
      simulatorVersion: String(doc.simulatorVersion || ""),
      engine: String(doc.engine || ""),
      seed: doc.seed ?? null,
      forcing: doc.forcing ?? null,
      requestedBy: String(doc.requestedBy || ""),
      requestedByUserId: String(doc.requestedByUserId || ""),
      status: doc.status === "error" ? "error" : "done",
      error: String(doc.error || ""),
      createdAt:
        doc.createdAt instanceof Date ? doc.createdAt : completedAt,
      completedAt,
      pinned: false,
      expireAt: computeExpireAt(completedAt, env.simulationRunTtlDays),
    },
    flushSimulations
  );
}

export async function flushOriginDataQueues() {
  await Promise.all([
    flushAis(),
    flushGaps(),
    flushProviders(),
    flushSimulations(),
  ]);
}

export function _originDataWriterTestState() {
  return {
    queues,
    lastSeenByMmsi,
    enabled: enabled(),
  };
}

export function _resetOriginDataWriterForTests() {
  for (const key of Object.keys(queues)) queues[key].length = 0;
  for (const key of Object.keys(timers)) {
    if (timers[key]) clearTimeout(timers[key]);
    timers[key] = null;
  }
  lastSeenByMmsi.clear();
}
