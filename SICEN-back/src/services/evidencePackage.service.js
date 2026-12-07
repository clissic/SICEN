import { createWriteStream, createReadStream } from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import archiver from "archiver";
import { isValidObjectId } from "mongoose";
import { CarFinesMongoose } from "../DAO/models/mongoose/carFines.mongoose.js";
import { ShipFinesMongoose } from "../DAO/models/mongoose/shipFines.mongoose.js";
import { PersonalFinesMongoose } from "../DAO/models/mongoose/personalFines.mongoose.js";
import { VesselInspectionMongoose } from "../DAO/models/mongoose/vesselInspections.mongoose.js";
import { VesselMongoose } from "../DAO/models/mongoose/vessels.mongoose.js";
import { fileURLToPath } from "node:url";
import { AisRawMessageMongoose } from "../DAO/models/mongoose/aisRawMessages.mongoose.js";
import { AisSignalGapMongoose } from "../DAO/models/mongoose/aisSignalGaps.mongoose.js";
import { ProviderResponseMongoose } from "../DAO/models/mongoose/providerResponses.mongoose.js";
import { SimulationRunMongoose } from "../DAO/models/mongoose/simulationRuns.mongoose.js";
import { EvidencePackageMongoose } from "../DAO/models/mongoose/evidencePackages.mongoose.js";
import {
  EVIDENCE_PACKAGE_CASE_TYPES,
  EVIDENCE_PACKAGE_FORMAT_VERSION,
  EVIDENCE_PACKAGE_MANIFEST_NAME,
  EVIDENCE_PACKAGE_PUBLIC_KEY_NAME,
  EVIDENCE_PACKAGE_PURPOSE,
  EVIDENCE_PACKAGE_REPORT_NAME,
  EVIDENCE_PACKAGE_SHA256SUMS_NAME,
  EVIDENCE_PACKAGE_SIGNATURE_NAME,
} from "../constants/evidencePackage.js";
import { CAR_FINE_PROVES_DIR } from "../utils/carFineProveFiles.js";
import { SHIP_FINE_PROVES_DIR } from "../utils/shipFineProveFiles.js";
import { PERSONAL_FINE_PROVES_DIR } from "../utils/personalFineProveFiles.js";
import { INSPECTION_PDFS_DIR } from "../utils/inspectionPDFFiles.js";
import {
  fingerprintFile,
  verifyFileSha256,
} from "../utils/evidenceHash.js";
import {
  getCustodyEntitySummary,
  recordCustody,
  verifyCustodyChainEntries,
} from "../utils/custodyAudit.js";
import { buildEvidencePackageHtmlReport } from "../utils/evidencePackageReport.js";
import {
  buildSha256SumsLines,
  getEvidencePackageSigning,
  sha256HexOfBuffer,
  signSha256Sums,
} from "../utils/evidencePackageSigning.js";
import { resolveSicenCommit } from "../utils/sicenVersion.js";
import {
  getStorageDriver,
  putEvidenceObject,
  getSignedDownloadUrlForKey,
  isS3Driver,
} from "./storage/storage.service.js";
import { logger } from "../utils/logger.js";

const FINE_MODELS = {
  carFine: CarFinesMongoose,
  shipFine: ShipFinesMongoose,
  personalFine: PersonalFinesMongoose,
};

function httpError(msg, status = 400, code) {
  const err = new Error(msg);
  err.status = status;
  if (code) err.code = code;
  return err;
}

function uploadsRootForUrl(url) {
  const value = String(url || "");
  if (value.startsWith("/uploads/carFineProves/")) {
    return {
      dir: CAR_FINE_PROVES_DIR,
      name: value.slice("/uploads/carFineProves/".length),
      purpose: "carFineProves",
    };
  }
  if (value.startsWith("/uploads/shipFineProves/")) {
    return {
      dir: SHIP_FINE_PROVES_DIR,
      name: value.slice("/uploads/shipFineProves/".length),
      purpose: "shipFineProves",
    };
  }
  if (value.startsWith("/uploads/personalFineProves/")) {
    return {
      dir: PERSONAL_FINE_PROVES_DIR,
      name: value.slice("/uploads/personalFineProves/".length),
      purpose: "personalFineProves",
    };
  }
  if (value.startsWith("/uploads/inspectionsERP/")) {
    return {
      dir: INSPECTION_PDFS_DIR,
      name: value.slice("/uploads/inspectionsERP/".length),
      purpose: "inspectionsERP",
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

function safeArchiveName(name, fallback) {
  const cleaned = String(name || "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
  return cleaned || fallback;
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function readEvidenceBytes(record) {
  const driver = getStorageDriver();
  if (record.storageKey) {
    const stream = await driver.getObjectStream(record.storageKey);
    return streamToBuffer(stream);
  }
  const mapped = uploadsRootForUrl(record.url);
  if (!mapped || !safeBasename(mapped.name)) {
    throw httpError(
      `No se pudo resolver el archivo de evidencia ${record.url || ""}.`,
      404
    );
  }
  if (driver.name === "local" || driver.getAbsolutePath) {
    const absolute = path.resolve(mapped.dir, mapped.name);
    const root = path.resolve(mapped.dir);
    if (!absolute.startsWith(root + path.sep)) {
      throw httpError("Ruta de evidencia inválida.", 400);
    }
    try {
      return await fsp.readFile(absolute);
    } catch {
      /* fall through to key lookup */
    }
  }
  const legacyKey = `${mapped.purpose}/${mapped.name}`;
  if (await driver.exists(legacyKey)) {
    return streamToBuffer(await driver.getObjectStream(legacyKey));
  }
  throw httpError(
    `Archivo de evidencia no encontrado: ${mapped.name}`,
    404
  );
}

function sanitizeFineCase(doc, entityType) {
  if (!doc) return null;
  const base = {
    entityType,
    fine_number: doc.fine_number,
    fine_date: doc.fine_date,
    fine_time: doc.fine_time,
    fine_datetime_utc: doc.fine_datetime_utc || null,
    fine_article: doc.fine_article,
    fine_amount: doc.fine_amount,
    fine_extra_amount: doc.fine_extra_amount ?? null,
    fine_author: doc.fine_author,
    fine_status: doc.fine_status,
    voidedAt: doc.voidedAt || null,
    voidedBy: doc.voidedBy || "",
    voidReason: doc.voidReason || "",
    last_modified_by: doc.last_modified_by || "",
  };
  if (entityType === "carFine") {
    return {
      ...base,
      car_brand: doc.car_brand,
      car_model: doc.car_model,
      car_reg_number: doc.car_reg_number,
      owner_ci: doc.owner_ci || "",
      owner_name: doc.owner_name || "",
      owner_tel: doc.owner_tel || "",
      owner_dir: doc.owner_dir || "",
    };
  }
  if (entityType === "shipFine") {
    return {
      ...base,
      omi: doc.omi,
      ship_reg_number: doc.ship_reg_number,
      flag: doc.flag || "",
      owner_ci: doc.owner_ci || "",
      owner_name: doc.owner_name || "",
      owner_tel: doc.owner_tel || "",
      owner_dir: doc.owner_dir || "",
    };
  }
  return {
    ...base,
    person_ci: doc.person_ci || "",
    person_first_name: doc.person_first_name || "",
    person_last_name: doc.person_last_name || "",
    person_nationality: doc.person_nationality || "",
    person_birth_date: doc.person_birth_date || "",
    person_sex: doc.person_sex || "",
    person_tel: doc.person_tel || "",
    person_dir: doc.person_dir || "",
  };
}

function sanitizeInspectionCase(doc, vessel) {
  return {
    entityType: "vesselInspection",
    id: String(doc._id),
    vesselId: String(doc.vesselId || ""),
    arrivalDate: doc.arrivalDate || null,
    inspectionDate: doc.inspectionDate || null,
    arrivalPort: doc.arrivalPort || "",
    cialaPriority: doc.cialaPriority || "",
    inspectionPerformed: Boolean(doc.inspectionPerformed),
    deficiencies: Array.isArray(doc.deficiencies) ? doc.deficiencies : [],
    inspectors: Array.isArray(doc.inspectors) ? doc.inspectors : [],
    voidedAt: doc.voidedAt || null,
    voidedBy: doc.voidedBy || "",
    voidReason: doc.voidReason || "",
    vessel: vessel
      ? {
          name: vessel.generalInfo?.name || "",
          imoNumber: vessel.identification?.imoNumber || "",
          nationalRegistryNumber:
            vessel.identification?.nationalRegistryNumber || "",
          mmsi: vessel.identification?.mmsi || "",
          flagState: vessel.generalInfo?.flagState || "",
        }
      : null,
  };
}

async function loadCaseDocument(entityType, entityId) {
  if (!EVIDENCE_PACKAGE_CASE_TYPES.includes(entityType)) {
    throw httpError("Tipo de caso no válido para el paquete.", 400);
  }
  if (FINE_MODELS[entityType]) {
    const fineNumber = Number(entityId);
    if (!Number.isInteger(fineNumber) || fineNumber <= 0) {
      throw httpError("Número de multa no válido.", 400);
    }
    const doc = await FINE_MODELS[entityType]
      .findOne({ fine_number: fineNumber })
      .lean()
      .exec();
    if (!doc) throw httpError("No se encontró el caso.", 404);
    return { doc, caseSummary: sanitizeFineCase(doc, entityType), mmsi: null };
  }
  if (!isValidObjectId(entityId)) {
    throw httpError("Identificador de inspección no válido.", 400);
  }
  const doc = await VesselInspectionMongoose.findById(entityId).lean().exec();
  if (!doc) throw httpError("No se encontró el caso.", 404);
  const vessel = doc.vesselId
    ? await VesselMongoose.findById(doc.vesselId).lean().exec()
    : null;
  const mmsi = String(vessel?.identification?.mmsi || "").trim() || null;
  return {
    doc,
    caseSummary: sanitizeInspectionCase(doc, vessel),
    mmsi,
  };
}

function collectEvidenceRecords(entityType, doc) {
  if (FINE_MODELS[entityType]) {
    return [
      ...(Array.isArray(doc.fine_proves_evidence) ? doc.fine_proves_evidence : []),
      ...(Array.isArray(doc.fine_proves_previous) ? doc.fine_proves_previous : []),
    ];
  }
  const records = [];
  if (doc.inspectionPDFEvidence) records.push(doc.inspectionPDFEvidence);
  if (Array.isArray(doc.inspectionPDFPrevious)) {
    records.push(...doc.inspectionPDFPrevious);
  }
  return records;
}

async function resolveMmsiForShipFine(doc) {
  const omi = doc?.omi != null ? String(doc.omi) : "";
  const reg = String(doc?.ship_reg_number || "").trim();
  const filter = [];
  if (omi) filter.push({ "identification.imoNumber": omi });
  if (reg) filter.push({ "identification.nationalRegistryNumber": reg });
  if (!filter.length) return null;
  const vessel = await VesselMongoose.findOne({ $or: filter }).lean().exec();
  const mmsi = String(vessel?.identification?.mmsi || "").trim();
  return mmsi || null;
}

async function loadPinnedOrigin(mmsi) {
  if (!mmsi || !/^\d{5,9}$/.test(mmsi)) {
    return {
      mmsi: mmsi || null,
      aisRawMessages: [],
      aisSignalGaps: [],
      providerResponses: [],
      simulationRuns: [],
    };
  }
  const [
    aisRawMessages,
    aisSignalGaps,
    providerResponses,
    simulationRuns,
  ] = await Promise.all([
    AisRawMessageMongoose.find({ mmsi, pinned: true }).lean().exec(),
    AisSignalGapMongoose.find({ mmsi, pinned: true }).lean().exec(),
    ProviderResponseMongoose.find({
      pinned: true,
      $or: [
        { "params.mmsi": mmsi },
        { linkedId: mmsi },
        { pinLabel: new RegExp(mmsi) },
      ],
    })
      .lean()
      .exec(),
    SimulationRunMongoose.find({
      pinned: true,
      $or: [
        { "input.mmsi": mmsi },
        { pinLabel: new RegExp(mmsi) },
      ],
    })
      .lean()
      .exec(),
  ]);
  return {
    mmsi,
    aisRawMessages,
    aisSignalGaps,
    providerResponses,
    simulationRuns,
  };
}

async function writeJsonFile(dir, relativePath, value) {
  const absolute = path.join(dir, relativePath);
  await fsp.mkdir(path.dirname(absolute), { recursive: true });
  const body = Buffer.from(JSON.stringify(value, null, 2), "utf8");
  await fsp.writeFile(absolute, body);
  return { relativePath, body, sha256: sha256HexOfBuffer(body) };
}

async function writeTextFile(dir, relativePath, text) {
  const absolute = path.join(dir, relativePath);
  await fsp.mkdir(path.dirname(absolute), { recursive: true });
  const body = Buffer.from(String(text), "utf8");
  await fsp.writeFile(absolute, body);
  return { relativePath, body, sha256: sha256HexOfBuffer(body) };
}

async function zipDirectory(sourceDir, zipPath) {
  await fsp.mkdir(path.dirname(zipPath), { recursive: true });
  const output = createWriteStream(zipPath);
  const archive = archiver("zip", { zlib: { level: 9 } });
  const done = new Promise((resolve, reject) => {
    output.on("close", resolve);
    output.on("error", reject);
    archive.on("error", reject);
  });
  archive.pipe(output);
  archive.directory(sourceDir, false);
  await archive.finalize();
  await done;
}

export async function buildEvidencePackageFiles({
  entityType,
  entityId,
  user,
  now = new Date(),
  signing = getEvidencePackageSigning(),
}) {
  if (!signing.configured || !signing.privateKey) {
    throw httpError(
      "La firma del paquete no está configurada. Defina EVIDENCE_PACKAGE_PRIVATE_KEY.",
      503,
      "EVIDENCE_PACKAGE_SIGNING_UNCONFIGURED"
    );
  }

  const { doc, caseSummary, mmsi: mmsiFromCase } = await loadCaseDocument(
    entityType,
    entityId
  );
  let mmsi = mmsiFromCase;
  if (!mmsi && entityType === "shipFine") {
    mmsi = await resolveMmsiForShipFine(doc);
  }

  const evidenceRecords = collectEvidenceRecords(entityType, doc);
  const custody = await getCustodyEntitySummary(entityType, String(entityId));
  const custodyCheck = verifyCustodyChainEntries(custody.entries || []);
  const origin = await loadPinnedOrigin(mmsi);

  const workDir = await fsp.mkdtemp(
    path.join(os.tmpdir(), "sicen-evidence-package-")
  );
  const hashedEntries = [];
  const manifestFiles = [];

  try {
    let index = 0;
    for (const record of evidenceRecords) {
      index += 1;
      const bytes = await readEvidenceBytes(record);
      const sha256 = sha256HexOfBuffer(bytes);
      if (
        record.sha256 &&
        String(record.sha256).toLowerCase() !== sha256
      ) {
        throw httpError(
          `La huella del archivo no coincide al armar el paquete (${record.url || record.originalName || index}).`,
          409,
          "EVIDENCE_HASH_MISMATCH"
        );
      }
      if (record.sha256) {
        const okDisk =
          record.storageKey || !uploadsRootForUrl(record.url)
            ? true
            : await (async () => {
                const mapped = uploadsRootForUrl(record.url);
                if (!mapped || !safeBasename(mapped.name)) return true;
                const absolute = path.resolve(mapped.dir, mapped.name);
                try {
                  return await verifyFileSha256(absolute, record.sha256);
                } catch {
                  return true;
                }
              })();
        if (okDisk === false) {
          throw httpError(
            "Un archivo de evidencia no coincide con su huella en disco.",
            409,
            "EVIDENCE_HASH_MISMATCH"
          );
        }
      }
      const original =
        record.originalName ||
        path.basename(String(record.url || `evidence-${index}`));
      const archiveName = `evidence/${String(index).padStart(3, "0")}-${safeArchiveName(
        original,
        `file-${index}`
      )}`;
      const absolute = path.join(workDir, archiveName);
      await fsp.mkdir(path.dirname(absolute), { recursive: true });
      await fsp.writeFile(absolute, bytes);
      hashedEntries.push({ relativePath: archiveName, sha256 });
      manifestFiles.push({
        name: archiveName,
        type: record.mimeType || "application/octet-stream",
        mimeType: record.mimeType || "application/octet-stream",
        sizeBytes: bytes.length,
        sha256,
        capturedAt: record.uploadedAt
          ? new Date(record.uploadedAt).toISOString()
          : null,
        origin: record.origin || "upload",
        sourceUrl: record.url || "",
        previous: Boolean(record.supersededAt),
      });
    }

    const caseFile = await writeJsonFile(workDir, "case/case.json", caseSummary);
    hashedEntries.push({
      relativePath: caseFile.relativePath,
      sha256: caseFile.sha256,
    });

    const custodyPayload = {
      entityType,
      entityId: String(entityId),
      chainIntact: custody.chainIntact,
      entityChainOk: custodyCheck.ok,
      chain: custody.chain,
      entries: custody.entries,
    };
    const custodyFile = await writeJsonFile(
      workDir,
      "custody/chain.json",
      custodyPayload
    );
    hashedEntries.push({
      relativePath: custodyFile.relativePath,
      sha256: custodyFile.sha256,
    });

    const originFiles = [
      ["origin/ais_raw_messages.json", origin.aisRawMessages],
      ["origin/ais_signal_gaps.json", origin.aisSignalGaps],
      ["origin/provider_responses.json", origin.providerResponses],
      ["origin/simulation_runs.json", origin.simulationRuns],
    ];
    for (const [rel, data] of originFiles) {
      const written = await writeJsonFile(workDir, rel, data);
      hashedEntries.push({
        relativePath: written.relativePath,
        sha256: written.sha256,
      });
    }

    const originSummary = {
      mmsi: origin.mmsi,
      aisRawMessages: origin.aisRawMessages.length,
      aisSignalGaps: origin.aisSignalGaps.length,
      providerResponses: origin.providerResponses.length,
      simulationRuns: origin.simulationRuns.length,
      note: "Solo se incluyen registros fijados (pinned) vinculados al MMSI del caso, cuando existe.",
    };

    const sicenCommit = resolveSicenCommit();
    const generatedAtUtc = now.toISOString();
    const manifest = {
      formatVersion: EVIDENCE_PACKAGE_FORMAT_VERSION,
      caseType: entityType,
      caseId: String(entityId),
      generatedAtUtc,
      generatedBy: {
        email: String(user?.email || ""),
        role: String(user?.role || ""),
        userId: user?._id != null ? String(user._id) : "",
      },
      sicenCommit,
      signing: {
        algorithm: signing.signingAlg,
        keyVersion: signing.keyVersion,
      },
      files: manifestFiles,
      custody: {
        entries: (custody.entries || []).length,
        chainIntact: custody.chainIntact,
        entityChainOk: custodyCheck.ok,
      },
      origin: originSummary,
      methodology: {
        observed:
          "Archivos de evidencia con SHA-256, AIS crudo y respuestas de proveedores.",
        estimatedOrSimulated:
          "Corridas HC/SAR: resultados de modelo, no observaciones instrumentales.",
      },
    };

    const reportHtml = buildEvidencePackageHtmlReport({
      manifest,
      caseSummary,
      custody: custodyPayload,
      originSummary,
    });
    const reportFile = await writeTextFile(
      workDir,
      EVIDENCE_PACKAGE_REPORT_NAME,
      reportHtml
    );
    hashedEntries.push({
      relativePath: reportFile.relativePath,
      sha256: reportFile.sha256,
    });

    const manifestFile = await writeJsonFile(
      workDir,
      EVIDENCE_PACKAGE_MANIFEST_NAME,
      manifest
    );
    hashedEntries.push({
      relativePath: manifestFile.relativePath,
      sha256: manifestFile.sha256,
    });

    const publicKeyFile = await writeTextFile(
      workDir,
      EVIDENCE_PACKAGE_PUBLIC_KEY_NAME,
      signing.publicKeyPem
    );
    hashedEntries.push({
      relativePath: publicKeyFile.relativePath,
      sha256: publicKeyFile.sha256,
    });

    hashedEntries.sort((a, b) =>
      a.relativePath.localeCompare(b.relativePath)
    );
    const sha256SumsText =
      buildSha256SumsLines(hashedEntries) +
      (hashedEntries.length ? "\n" : "");
    await writeTextFile(
      workDir,
      EVIDENCE_PACKAGE_SHA256SUMS_NAME,
      sha256SumsText
    );

    const signatureDoc = signSha256Sums(sha256SumsText, signing);
    await writeJsonFile(
      workDir,
      EVIDENCE_PACKAGE_SIGNATURE_NAME,
      signatureDoc
    );

    return {
      workDir,
      manifest,
      sha256SumsText,
      signatureDoc,
      custodyPayload,
      originSummary,
      caseSummary,
    };
  } catch (error) {
    await fsp.rm(workDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
}

export async function createEvidencePackage({
  entityType,
  entityId,
  user,
  reqMeta = {},
  now = new Date(),
}) {
  const signing = getEvidencePackageSigning();
  const built = await buildEvidencePackageFiles({
    entityType,
    entityId,
    user,
    now,
    signing,
  });

  const packageId = randomUUID();
  const zipName = `sicen-evidence-${entityType}-${safeArchiveName(
    String(entityId),
    "case"
  )}-${packageId}.zip`;
  const zipPath = path.join(os.tmpdir(), zipName);

  try {
    await zipDirectory(built.workDir, zipPath);
    const { sha256, sizeBytes } = await fingerprintFile(zipPath);
    const expiresAt = new Date(
      now.getTime() + signing.downloadTtlSeconds * 1000
    );

    let storageKey = "";
    let localPath = "";
    const driver = getStorageDriver();
    if (driver.name === "s3") {
      const put = await putEvidenceObject({
        purpose: EVIDENCE_PACKAGE_PURPOSE,
        userId: user?._id != null ? String(user._id) : "system",
        filePath: zipPath,
        originalName: zipName,
        mimeType: "application/zip",
        sha256,
        sizeBytes,
      });
      storageKey = put.key;
    } else {
      const destDir = path.join(
        path.dirname(fileURLToPath(import.meta.url)),
        "..",
        "..",
        "storage",
        EVIDENCE_PACKAGE_PURPOSE
      );
      await fsp.mkdir(destDir, { recursive: true });
      localPath = path.join(destDir, `${packageId}.zip`);
      await fsp.copyFile(zipPath, localPath);
      storageKey = `${EVIDENCE_PACKAGE_PURPOSE}/${packageId}.zip`;
      try {
        await driver.putObject({
          key: storageKey,
          filePath: localPath,
          contentType: "application/zip",
          sha256,
          sizeBytes,
        });
      } catch {
        /* local copy already kept */
      }
    }

    const record = await EvidencePackageMongoose.create({
      packageId,
      entityType,
      entityId: String(entityId),
      generatedAt: now,
      generatedByEmail: String(user?.email || ""),
      generatedByRole: String(user?.role || ""),
      generatedByUserId: user?._id != null ? String(user._id) : "",
      sicenCommit: built.manifest.sicenCommit,
      storageKey,
      localPath,
      zipSha256: sha256,
      sizeBytes,
      downloadExpiresAt: expiresAt,
      signingAlg: signing.signingAlg,
      keyVersion: signing.keyVersion,
      manifestSummary: {
        files: built.manifest.files.length,
        origin: built.originSummary,
        custodyEntries: built.manifest.custody.entries,
      },
    });

    await recordCustody({
      action: "export",
      entityType,
      entityId: String(entityId),
      afterHash: sha256,
      evidenceUrl: `evidencePackage:${packageId}`,
      actorEmail: String(user?.email || ""),
      actorRole: String(user?.role || ""),
      actorUserId: user?._id != null ? String(user._id) : "",
      ip: reqMeta.ip || "",
      userAgent: reqMeta.userAgent || "",
      at: now,
    });
    await recordCustody({
      action: "export",
      entityType: "evidencePackage",
      entityId: packageId,
      afterHash: sha256,
      actorEmail: String(user?.email || ""),
      actorRole: String(user?.role || ""),
      actorUserId: user?._id != null ? String(user._id) : "",
      ip: reqMeta.ip || "",
      userAgent: reqMeta.userAgent || "",
      at: now,
    });

    let signedDownloadUrl = null;
    if (isS3Driver() && storageKey) {
      signedDownloadUrl = await getSignedDownloadUrlForKey(
        storageKey,
        signing.downloadTtlSeconds
      );
    }

    return {
      packageId,
      entityType,
      entityId: String(entityId),
      generatedAtUtc: now.toISOString(),
      expiresAtUtc: expiresAt.toISOString(),
      zipSha256: sha256,
      sizeBytes,
      downloadPath: `/api/evidence-packages/${packageId}/download`,
      signedDownloadUrl,
      manifest: built.manifest,
      record,
    };
  } finally {
    await fsp.rm(built.workDir, { recursive: true, force: true }).catch(() => {});
    await fsp.unlink(zipPath).catch(() => {});
  }
}

export async function openEvidencePackageStream(packageId) {
  const doc = await EvidencePackageMongoose.findOne({ packageId })
    .lean()
    .exec();
  if (!doc) throw httpError("Paquete no encontrado.", 404);
  if (
    doc.downloadExpiresAt &&
    new Date(doc.downloadExpiresAt).getTime() < Date.now()
  ) {
    throw httpError(
      "El enlace de descarga del paquete expiró. Genere uno nuevo.",
      410,
      "EVIDENCE_PACKAGE_EXPIRED"
    );
  }

  const driver = getStorageDriver();
  if (doc.storageKey && (await driver.exists(doc.storageKey))) {
    const stream = await driver.getObjectStream(doc.storageKey);
    return {
      doc,
      stream: Readable.from(stream),
      filename: `sicen-evidence-${doc.entityType}-${doc.entityId}.zip`,
    };
  }
  if (doc.localPath) {
    await fsp.access(doc.localPath);
    return {
      doc,
      stream: createReadStream(doc.localPath),
      filename: `sicen-evidence-${doc.entityType}-${doc.entityId}.zip`,
    };
  }
  throw httpError("El archivo del paquete ya no está disponible.", 404);
}

export async function getEvidencePackageSignedUrl(packageId) {
  const doc = await EvidencePackageMongoose.findOne({ packageId })
    .lean()
    .exec();
  if (!doc) throw httpError("Paquete no encontrado.", 404);
  if (
    doc.downloadExpiresAt &&
    new Date(doc.downloadExpiresAt).getTime() < Date.now()
  ) {
    throw httpError("El enlace de descarga del paquete expiró.", 410);
  }
  if (!isS3Driver() || !doc.storageKey) return null;
  const signing = getEvidencePackageSigning();
  return getSignedDownloadUrlForKey(
    doc.storageKey,
    signing.downloadTtlSeconds
  );
}
