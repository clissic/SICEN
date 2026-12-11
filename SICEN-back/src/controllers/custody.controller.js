import path from "node:path";
import { isValidObjectId } from "mongoose";
import { CarFinesMongoose } from "../DAO/models/mongoose/carFines.mongoose.js";
import { PersonalFinesMongoose } from "../DAO/models/mongoose/personalFines.mongoose.js";
import { ShipFinesMongoose } from "../DAO/models/mongoose/shipFines.mongoose.js";
import { VesselInspectionMongoose } from "../DAO/models/mongoose/vesselInspections.mongoose.js";
import { VesselMongoose } from "../DAO/models/mongoose/vessels.mongoose.js";
import { CUSTODY_ENTITY_TYPES } from "../constants/custody.js";
import {
  getCustodyEntitySummary,
  verifyCustodyChain,
} from "../utils/custodyAudit.js";
import { CAR_FINE_PROVES_DIR } from "../utils/carFineProveFiles.js";
import { SHIP_FINE_PROVES_DIR } from "../utils/shipFineProveFiles.js";
import { PERSONAL_FINE_PROVES_DIR } from "../utils/personalFineProveFiles.js";
import { INSPECTION_PDFS_DIR } from "../utils/inspectionPDFFiles.js";
import { verifyFileSha256 } from "../utils/evidenceHash.js";
import { logger } from "../utils/logger.js";

const FINE_MODELS = {
  carFine: CarFinesMongoose,
  shipFine: ShipFinesMongoose,
  personalFine: PersonalFinesMongoose,
};

const FINE_STATUS_LABEL = {
  due: "Pendiente",
  paid: "Pagada",
  cancelled: "Anulada",
};

function field(label, value) {
  const text = value == null ? "" : String(value).trim();
  return { label, value: text };
}

function fineStatusLabel(status) {
  const key = String(status || "").trim();
  return FINE_STATUS_LABEL[key] || key;
}

async function findVesselForShipFine(doc) {
  const omi = doc?.omi != null ? String(doc.omi).trim() : "";
  const reg = String(doc?.ship_reg_number || "").trim();
  const or = [];
  if (omi) or.push({ "identification.imoNumber": omi });
  if (reg) or.push({ "identification.nationalRegistryNumber": reg });
  if (!or.length) return null;
  return VesselMongoose.findOne({ $or: or })
    .select("vesselType identification generalInfo ownership")
    .lean()
    .exec();
}

function subjectFromFine(entityType, doc, vessel) {
  const info = vessel?.generalInfo || {};
  const id = vessel?.identification || {};
  const common = [
    field("Número", doc.fine_number),
    field("Fecha", doc.fine_date),
    field("Hora", doc.fine_time),
    field("Artículo", doc.fine_article),
    field("Estado", fineStatusLabel(doc.fine_status)),
  ];
  if (doc.voidedAt) {
    common.push(field("Registro anulado", doc.voidReason || "Sin motivo"));
  }

  if (entityType === "carFine") {
    const title =
      [doc.car_brand, doc.car_model].filter(Boolean).join(" ").trim() ||
      doc.car_reg_number ||
      "Vehículo";
    return {
      found: true,
      kind: "vehicle",
      title,
      subtitle: `Multa de vehículo ${doc.fine_number}`,
      fields: [
        field("Matrícula", doc.car_reg_number),
        field("Propietario", doc.owner_name),
        field("Documento", doc.owner_ci),
        field("Teléfono", doc.owner_tel),
        ...common,
      ],
    };
  }

  if (entityType === "shipFine") {
    const title =
      String(info.name || "").trim() ||
      (doc.ship_reg_number ? `Matrícula ${doc.ship_reg_number}` : "") ||
      (doc.omi ? `OMI ${doc.omi}` : "Buque");
    return {
      found: true,
      kind: "vessel",
      title,
      subtitle: `Multa de buque ${doc.fine_number}`,
      fields: [
        field("Nombre", info.name),
        field("Matrícula", doc.ship_reg_number || id.nationalRegistryNumber),
        field("OMI", doc.omi || id.imoNumber),
        field("MMSI", id.mmsi),
        field("Bandera", doc.flag || info.flagState),
        field("Tipo", info.shipType),
        field("Propietario", doc.owner_name || vessel?.ownership?.owner),
        ...common,
      ],
    };
  }

  const person = [doc.person_first_name, doc.person_last_name]
    .filter(Boolean)
    .join(" ")
    .trim();
  return {
    found: true,
    kind: "person",
    title: person || "Persona",
    subtitle: `Multa personal ${doc.fine_number}`,
    fields: [
      field("Documento", doc.person_ci),
      field("Nacionalidad", doc.person_nationality),
      field("Nacimiento", doc.person_birth_date),
      field("Teléfono", doc.person_tel),
      ...common,
    ],
  };
}

function subjectFromInspection(doc, vessel) {
  const info = vessel?.generalInfo || {};
  const id = vessel?.identification || {};
  const title = String(info.name || "").trim() || "Inspección sin buque vinculado";
  return {
    found: true,
    kind: "inspection",
    title,
    subtitle: "Inspección",
    fields: [
      field("Matrícula", id.nationalRegistryNumber),
      field("OMI", id.imoNumber),
      field("MMSI", id.mmsi),
      field("Bandera", info.flagState),
      field("Tipo", info.shipType || vessel?.vesselType),
      field("Puerto de arribo", doc.arrivalPort),
      field("Fecha de inspección", doc.inspectionDate),
      field(
        "Inspección realizada",
        doc.inspectionPerformed ? "Sí" : "No"
      ),
    ],
  };
}

async function loadSubject(entityType, entityId) {
  if (FINE_MODELS[entityType]) {
    const fineNumber = Number(entityId);
    if (!Number.isInteger(fineNumber) || fineNumber <= 0) {
      return {
        found: false,
        kind: entityType,
        title: "Identificador no válido",
        subtitle: "",
        fields: [],
      };
    }
    const doc = await FINE_MODELS[entityType]
      .findOne({ fine_number: fineNumber })
      .lean()
      .exec();
    if (!doc) {
      return {
        found: false,
        kind: entityType,
        title: `No se encontró la multa ${fineNumber}`,
        subtitle: "",
        fields: [],
      };
    }
    const vessel =
      entityType === "shipFine" ? await findVesselForShipFine(doc) : null;
    return subjectFromFine(entityType, doc, vessel);
  }

  if (entityType === "vesselInspection") {
    if (!isValidObjectId(entityId)) {
      return {
        found: false,
        kind: "inspection",
        title: "Identificador de inspección no válido",
        subtitle: "",
        fields: [],
      };
    }
    const doc = await VesselInspectionMongoose.findById(entityId).lean().exec();
    if (!doc) {
      return {
        found: false,
        kind: "inspection",
        title: "No se encontró la inspección",
        subtitle: "",
        fields: [],
      };
    }
    const vessel = doc.vesselId
      ? await VesselMongoose.findById(doc.vesselId)
          .select("vesselType identification generalInfo")
          .lean()
          .exec()
      : null;
    return subjectFromInspection(doc, vessel);
  }

  return null;
}

function uploadsRootForUrl(url) {
  const value = String(url || "");
  if (value.startsWith("/uploads/carFineProves/")) {
    return {
      dir: CAR_FINE_PROVES_DIR,
      name: value.slice("/uploads/carFineProves/".length),
    };
  }
  if (value.startsWith("/uploads/shipFineProves/")) {
    return {
      dir: SHIP_FINE_PROVES_DIR,
      name: value.slice("/uploads/shipFineProves/".length),
    };
  }
  if (value.startsWith("/uploads/personalFineProves/")) {
    return {
      dir: PERSONAL_FINE_PROVES_DIR,
      name: value.slice("/uploads/personalFineProves/".length),
    };
  }
  if (value.startsWith("/uploads/inspectionsERP/")) {
    return {
      dir: INSPECTION_PDFS_DIR,
      name: value.slice("/uploads/inspectionsERP/".length),
    };
  }
  return null;
}

function safeBasename(name) {
  return (
    typeof name === "string" &&
    name.length > 0 &&
    !name.includes("..") &&
    !name.includes("/") &&
    !name.includes("\\")
  );
}

async function loadEvidenceRecords(entityType, entityId) {
  if (FINE_MODELS[entityType]) {
    const fineNumber = Number(entityId);
    if (!Number.isInteger(fineNumber) || fineNumber <= 0) return null;
    const doc = await FINE_MODELS[entityType]
      .findOne({ fine_number: fineNumber })
      .select("fine_proves_evidence fine_proves_previous")
      .lean()
      .exec();
    if (!doc) return null;
    return [
      ...(Array.isArray(doc.fine_proves_evidence) ? doc.fine_proves_evidence : []),
      ...(Array.isArray(doc.fine_proves_previous) ? doc.fine_proves_previous : []),
    ];
  }
  if (entityType === "vesselInspection") {
    const doc = await VesselInspectionMongoose.findById(entityId)
      .select("inspectionPDFEvidence inspectionPDFPrevious")
      .lean()
      .exec();
    if (!doc) return null;
    const records = [];
    if (doc.inspectionPDFEvidence) records.push(doc.inspectionPDFEvidence);
    if (Array.isArray(doc.inspectionPDFPrevious)) {
      records.push(...doc.inspectionPDFPrevious);
    }
    return records;
  }
  return [];
}

export const custodyController = {
  async getEntityHistory(req, res) {
    try {
      const { entityType, entityId } = req.params;
      if (!CUSTODY_ENTITY_TYPES.includes(entityType)) {
        return res.status(400).json({
          ok: false,
          msg: "Tipo de entidad no válido.",
        });
      }
      const summary = await getCustodyEntitySummary(entityType, entityId);
      const subject = await loadSubject(entityType, entityId);
      const evidence = await loadEvidenceRecords(entityType, entityId);
      const hashChecks = [];
      for (const record of evidence || []) {
        const mapped = uploadsRootForUrl(record.url);
        if (!mapped || !safeBasename(mapped.name) || !record.sha256) {
          hashChecks.push({
            url: record.url,
            sha256: record.sha256 || "",
            matches: false,
            reason: "ruta_invalida",
          });
          continue;
        }
        const absolute = path.resolve(mapped.dir, mapped.name);
        const root = path.resolve(mapped.dir);
        if (!absolute.startsWith(root + path.sep)) {
          hashChecks.push({
            url: record.url,
            sha256: record.sha256,
            matches: false,
            reason: "ruta_invalida",
          });
          continue;
        }
        const matches = await verifyFileSha256(absolute, record.sha256);
        hashChecks.push({
          url: record.url,
          sha256: record.sha256,
          matches,
          reason: matches ? null : "hash_mismatch_or_missing",
        });
      }
      return res.status(200).json({
        ok: true,
        ...summary,
        subject,
        hashChecks,
        evidenceIntact:
          hashChecks.length === 0 || hashChecks.every((item) => item.matches),
      });
    } catch (error) {
      logger.error("custody.getEntityHistory: " + (error?.message || error));
      return res.status(500).json({
        ok: false,
        msg: "No se pudo obtener el historial de custodia.",
      });
    }
  },

  async verifyChain(req, res) {
    try {
      const result = await verifyCustodyChain();
      return res.status(200).json({
        ok: true,
        chainIntact: result.ok,
        ...result,
      });
    } catch (error) {
      logger.error("custody.verifyChain: " + (error?.message || error));
      return res.status(500).json({
        ok: false,
        msg: "No se pudo verificar la cadena de custodia.",
      });
    }
  },
};
