import path from "node:path";
import { CarFinesMongoose } from "../DAO/models/mongoose/carFines.mongoose.js";
import { PersonalFinesMongoose } from "../DAO/models/mongoose/personalFines.mongoose.js";
import { ShipFinesMongoose } from "../DAO/models/mongoose/shipFines.mongoose.js";
import { VesselInspectionMongoose } from "../DAO/models/mongoose/vesselInspections.mongoose.js";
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
