import mongoose from "mongoose";
import { CarFinesMongoose } from "../src/DAO/models/mongoose/carFines.mongoose.js";
import { PersonalFinesMongoose } from "../src/DAO/models/mongoose/personalFines.mongoose.js";
import { SeafarerLinkRequestMongoose } from "../src/DAO/models/mongoose/seafarerLinkRequests.mongoose.js";
import { ShipFinesMongoose } from "../src/DAO/models/mongoose/shipFines.mongoose.js";
import { VesselAdminRequestMongoose } from "../src/DAO/models/mongoose/vesselAdminRequests.mongoose.js";
import { VesselInspectionMongoose } from "../src/DAO/models/mongoose/vesselInspections.mongoose.js";
import { resolveMongoUri } from "../src/utils/db-connection.js";
import {
  buildFineBackfill,
  buildInspectionBackfill,
  buildRequestDocumentBackfill,
  findEvidenceMismatches,
} from "../src/utils/evidenceBackfill.js";
import { CAR_FINE_PROVES_DIR } from "../src/utils/carFineProveFiles.js";
import { INSPECTION_PDFS_DIR } from "../src/utils/inspectionPDFFiles.js";
import { PERSONAL_FINE_PROVES_DIR } from "../src/utils/personalFineProveFiles.js";
import { SEAFARER_LINK_IDENTITY_DIR } from "../src/utils/seafarerLinkIdentityFiles.js";
import { SHIP_FINE_PROVES_DIR } from "../src/utils/shipFineProveFiles.js";
import { VESSEL_ADMIN_PROOF_DIR } from "../src/utils/vesselAdminProofFiles.js";

const APPLY = process.env.EVIDENCE_BACKFILL_APPLY === "true";
const VERIFY = process.env.EVIDENCE_BACKFILL_VERIFY === "true";

const TARGETS = [
  {
    name: "carFines",
    Model: CarFinesMongoose,
    build: (doc) => buildFineBackfill(doc, CAR_FINE_PROVES_DIR),
    records: (doc) => doc.fine_proves_evidence ?? [],
    directory: CAR_FINE_PROVES_DIR,
  },
  {
    name: "shipFines",
    Model: ShipFinesMongoose,
    build: (doc) => buildFineBackfill(doc, SHIP_FINE_PROVES_DIR),
    records: (doc) => doc.fine_proves_evidence ?? [],
    directory: SHIP_FINE_PROVES_DIR,
  },
  {
    name: "personalFines",
    Model: PersonalFinesMongoose,
    build: (doc) => buildFineBackfill(doc, PERSONAL_FINE_PROVES_DIR),
    records: (doc) => doc.fine_proves_evidence ?? [],
    directory: PERSONAL_FINE_PROVES_DIR,
  },
  {
    name: "vesselInspections",
    Model: VesselInspectionMongoose,
    build: (doc) => buildInspectionBackfill(doc, INSPECTION_PDFS_DIR),
    records: (doc) => (doc.inspectionPDFEvidence ? [doc.inspectionPDFEvidence] : []),
    directory: INSPECTION_PDFS_DIR,
  },
  {
    name: "seafarerLinkRequests",
    Model: SeafarerLinkRequestMongoose,
    build: (doc) =>
      buildRequestDocumentBackfill(doc, "identityDocument", SEAFARER_LINK_IDENTITY_DIR),
  },
  {
    name: "vesselAdminRequests",
    Model: VesselAdminRequestMongoose,
    build: (doc) =>
      buildRequestDocumentBackfill(doc, "proofDocument", VESSEL_ADMIN_PROOF_DIR),
  },
];

async function processTarget(target) {
  const totals = { scanned: 0, updated: 0, hashed: 0, missing: 0, mismatches: 0 };
  for await (const doc of target.Model.find({}).lean().cursor()) {
    totals.scanned += 1;
    const { set, added, missing } = await target.build(doc);
    totals.hashed += added;
    totals.missing += missing.length;
    if (Object.keys(set).length > 0) {
      totals.updated += 1;
      if (APPLY) await target.Model.updateOne({ _id: doc._id }, { $set: set });
    }
    if (VERIFY && target.records) {
      const problems = await findEvidenceMismatches(
        target.records(doc),
        target.directory
      );
      totals.mismatches += problems.length;
      for (const problem of problems) {
        console.log(`  ${target.name} ${doc._id} ${problem.reason}: ${problem.url}`);
      }
    }
  }
  return totals;
}

async function main() {
  const uri = resolveMongoUri();
  if (!uri) throw new Error("MONGO_URI no está configurada.");
  console.log(APPLY ? "Modo APPLY: se escriben cambios." : "Modo DRY-RUN: no se escribe nada.");
  await mongoose.connect(uri);
  try {
    for (const target of TARGETS) {
      const totals = await processTarget(target);
      console.log(target.name, JSON.stringify(totals));
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
