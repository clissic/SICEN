import { isValidObjectId } from "mongoose";
import { AisRawMessageMongoose } from "../DAO/models/mongoose/aisRawMessages.mongoose.js";
import { AisSignalGapMongoose } from "../DAO/models/mongoose/aisSignalGaps.mongoose.js";
import { ProviderResponseMongoose } from "../DAO/models/mongoose/providerResponses.mongoose.js";
import { SimulationRunMongoose } from "../DAO/models/mongoose/simulationRuns.mongoose.js";
import { VesselMongoose } from "../DAO/models/mongoose/vessels.mongoose.js";
import { getCachedAisVessel } from "./aisBridge.service.js";
import {
  aisShipTypeLabel,
  identityFromMessages,
} from "../utils/aisVesselIdentity.js";
import { recordCustody } from "../utils/custodyAudit.js";
import { computeExpireAt, sha256Hex } from "../utils/originHash.js";
import env from "../config/env.config.js";

function httpError(msg, status = 400) {
  const err = new Error(msg);
  err.status = status;
  return err;
}

function parseRange(from, to) {
  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(to) : null;
  if (from && (!fromDate || !Number.isFinite(fromDate.getTime()))) {
    throw httpError("La fecha desde no es válida.");
  }
  if (to && (!toDate || !Number.isFinite(toDate.getTime()))) {
    throw httpError("La fecha hasta no es válida.");
  }
  if (fromDate && toDate && fromDate > toDate) {
    throw httpError("El rango de fechas es inválido.");
  }
  return { fromDate, toDate };
}

function firstFilled(...values) {
  for (const value of values) {
    if (value != null && String(value).trim() !== "") return value;
  }
  return "";
}

function labelShipType(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d+$/.test(text)) return aisShipTypeLabel(Number(text)) || text;
  return text;
}

function mapRegistry(doc) {
  if (!doc) return null;
  const id = doc.identification || {};
  const info = doc.generalInfo || {};
  return {
    name: String(info.name || "").trim(),
    vesselType: String(doc.vesselType || "").trim(),
    imo: String(id.imoNumber || "").trim(),
    callsign: String(id.callSign || "").trim(),
    flag: String(info.flagState || "").trim(),
    shipType: String(info.shipType || "").trim(),
    portOfRegistry: String(info.portOfRegistry || "").trim(),
    nationalRegistryNumber: String(id.nationalRegistryNumber || "").trim(),
    owner: String(doc.ownership?.owner || "").trim(),
    yearBuilt: info.yearBuilt ?? null,
  };
}

async function buildVesselCard(mmsi, messages) {
  const fromMessages = identityFromMessages(messages);
  const doc = await VesselMongoose.findOne({ "identification.mmsi": mmsi })
    .select("vesselType identification generalInfo ownership")
    .lean()
    .exec();
  const registry = mapRegistry(doc);
  const cache = getCachedAisVessel(mmsi);
  const cacheType = labelShipType(cache?.shipType);

  let nameSource = "";
  if (registry?.name) nameSource = "registro";
  else if (fromMessages.name) nameSource = "mensajes";
  else if (cache?.name) nameSource = "cuadro";

  return {
    mmsi,
    name: firstFilled(registry?.name, fromMessages.name, cache?.name),
    imo: firstFilled(registry?.imo, fromMessages.imo, cache?.imo),
    callsign: firstFilled(
      registry?.callsign,
      fromMessages.callsign,
      cache?.callsign
    ),
    flag: firstFilled(registry?.flag, fromMessages.flag, cache?.flag),
    shipType: firstFilled(
      registry?.shipType,
      fromMessages.shipType,
      cacheType
    ),
    destination: fromMessages.destination || "",
    lengthM: fromMessages.lengthM,
    beamM: fromMessages.beamM,
    draughtM: fromMessages.draughtM,
    nameSource,
    inRegistry: Boolean(registry),
    registry,
  };
}

function rangeFilter(field, fromDate, toDate) {
  if (!fromDate && !toDate) return {};
  const value = {};
  if (fromDate) value.$gte = fromDate;
  if (toDate) value.$lte = toDate;
  return { [field]: value };
}

export async function listAisRawByMmsi({
  mmsi,
  from,
  to,
  limit = 200,
} = {}) {
  const mmsiStr = String(mmsi ?? "").trim();
  if (!/^\d{5,9}$/.test(mmsiStr)) {
    throw httpError("MMSI inválido.");
  }
  const { fromDate, toDate } = parseRange(from, to);
  const lim = Math.min(Math.max(1, Number(limit) || 200), 1000);
  const filter = {
    mmsi: mmsiStr,
    ...rangeFilter("receivedAt", fromDate, toDate),
  };
  const [messages, gaps] = await Promise.all([
    AisRawMessageMongoose.find(filter)
      .sort({ receivedAt: 1 })
      .limit(lim)
      .lean()
      .exec(),
    AisSignalGapMongoose.find({
      mmsi: mmsiStr,
      ...rangeFilter("gapEndedAt", fromDate, toDate),
    })
      .sort({ gapEndedAt: 1 })
      .limit(lim)
      .lean()
      .exec(),
  ]);

  const hashChecks = messages.map((msg) => ({
    id: String(msg._id),
    rawSha256: msg.rawSha256,
    matches: sha256Hex(msg.raw || "") === String(msg.rawSha256 || ""),
  }));

  return {
    mmsi: mmsiStr,
    from: fromDate ? fromDate.toISOString() : null,
    to: toDate ? toDate.toISOString() : null,
    vessel: await buildVesselCard(mmsiStr, messages),
    messages,
    gaps,
    hashChecks,
    evidenceIntact: hashChecks.every((item) => item.matches),
  };
}

const PIN_TARGETS = {
  aisRawMessage: {
    Model: AisRawMessageMongoose,
    entityType: "aisRawMessage",
    ttlDays: () => env.aisRawTtlDays,
    timeField: "receivedAt",
  },
  aisSignalGap: {
    Model: AisSignalGapMongoose,
    entityType: "aisSignalGap",
    ttlDays: () => env.aisRawTtlDays,
    timeField: "receivedAt",
  },
  providerResponse: {
    Model: ProviderResponseMongoose,
    entityType: "providerResponse",
    ttlDays: () => env.providerResponseTtlDays,
    timeField: "receivedAt",
  },
  simulationRun: {
    Model: SimulationRunMongoose,
    entityType: "simulationRun",
    ttlDays: () => env.simulationRunTtlDays,
    timeField: "completedAt",
  },
};

export async function pinOriginRecords({
  kind,
  ids = [],
  mmsi,
  from,
  to,
  label = "",
  user,
} = {}) {
  const target = PIN_TARGETS[kind];
  if (!target) throw httpError("Tipo de dato de origen no válido.");
  const pinLabel = String(label || "").trim().slice(0, 200);
  const actorEmail = String(user?.email || "");
  const now = new Date();
  let filter = null;

  if (Array.isArray(ids) && ids.length > 0) {
    const objectIds = ids
      .map((id) => String(id || "").trim())
      .filter((id) => isValidObjectId(id));
    if (!objectIds.length) throw httpError("Ningún identificador es válido.");
    filter = { _id: { $in: objectIds } };
  } else if (kind === "aisRawMessage" || kind === "aisSignalGap") {
    const mmsiStr = String(mmsi ?? "").trim();
    if (!/^\d{5,9}$/.test(mmsiStr)) {
      throw httpError("MMSI inválido para fijar el rango.");
    }
    const { fromDate, toDate } = parseRange(from, to);
    if (!fromDate || !toDate) {
      throw httpError("Indicá desde y hasta para fijar por rango.");
    }
    filter = {
      mmsi: mmsiStr,
      ...(kind === "aisRawMessage"
        ? rangeFilter("receivedAt", fromDate, toDate)
        : rangeFilter("gapEndedAt", fromDate, toDate)),
    };
  } else {
    throw httpError("Indicá ids o un MMSI con rango de fechas.");
  }

  const update = {
    $set: {
      pinned: true,
      pinLabel,
      pinnedAt: now,
      pinnedBy: actorEmail,
    },
    $unset: { expireAt: 1 },
  };
  const result = await target.Model.updateMany(filter, update).exec();
  const entityId =
    Array.isArray(ids) && ids.length
      ? ids.map(String).slice(0, 5).join(",")
      : `${mmsi}:${from}:${to}`;

  await recordCustody({
    action: "pin",
    entityType: "originPin",
    entityId: `${kind}:${entityId}`.slice(0, 200),
    afterHash: "",
    actorEmail,
    actorRole: String(user?.role || ""),
    actorUserId: user?._id != null ? String(user._id) : "",
  });

  return {
    kind,
    matched: result.matchedCount ?? result.n ?? 0,
    modified: result.modifiedCount ?? result.nModified ?? 0,
    pinLabel,
  };
}

export async function unpinOriginRecords({ kind, ids = [], user } = {}) {
  const target = PIN_TARGETS[kind];
  if (!target) throw httpError("Tipo de dato de origen no válido.");
  const objectIds = (ids || [])
    .map((id) => String(id || "").trim())
    .filter((id) => isValidObjectId(id));
  if (!objectIds.length) throw httpError("Ningún identificador es válido.");

  const docs = await target.Model.find({ _id: { $in: objectIds } })
    .lean()
    .exec();
  let modified = 0;
  for (const doc of docs) {
    const base = doc[target.timeField] || doc.receivedAt || new Date();
    const res = await target.Model.updateOne(
      { _id: doc._id },
      {
        $set: {
          pinned: false,
          pinLabel: "",
          pinnedAt: null,
          pinnedBy: "",
          expireAt: computeExpireAt(base, target.ttlDays()),
        },
      }
    ).exec();
    modified += res.modifiedCount || 0;
  }

  await recordCustody({
    action: "unpin",
    entityType: "originPin",
    entityId: `${kind}:${objectIds.slice(0, 5).join(",")}`.slice(0, 200),
    actorEmail: String(user?.email || ""),
    actorRole: String(user?.role || ""),
    actorUserId: user?._id != null ? String(user._id) : "",
  });

  return { kind, modified };
}

export async function getSimulationRun(jobId) {
  const id = String(jobId || "").trim();
  if (!id) throw httpError("Identificador de simulación no válido.");
  const doc = await SimulationRunMongoose.findOne({ jobId: id }).lean().exec();
  if (!doc) throw httpError("Corrida no encontrada.", 404);
  const matches =
    !doc.resultSha256 ||
    sha256Hex(JSON.stringify(doc.result ?? null)) === doc.resultSha256;
  return { run: doc, hashMatches: matches };
}
