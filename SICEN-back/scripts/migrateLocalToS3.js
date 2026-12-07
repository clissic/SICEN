import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { resolveMongoUri } from "../src/utils/db-connection.js";
import { fingerprintFile, verifyFileSha256 } from "../src/utils/evidenceHash.js";
import { recordCustody } from "../src/utils/custodyAudit.js";
import { StoredFilesMongoose } from "../src/DAO/models/mongoose/storedFiles.mongoose.js";
import { createS3Driver } from "../src/services/storage/s3.driver.js";
import { webPathForPurposeLeaf } from "../src/services/storage/objectKey.js";
import { STORAGE_ROOT } from "../src/services/storage/local.driver.js";

const APPLY = process.env.STORAGE_MIGRATE_APPLY === "true";
const PURPOSES = [
  "carFineProves",
  "shipFineProves",
  "personalFineProves",
  "inspectionsERP",
  "avatars",
  "seafarerLinkIdentity",
  "vesselAdminProof",
];

function envConfig() {
  return {
    bucket: String(process.env.S3_BUCKET || "").trim(),
    region: String(process.env.S3_REGION || "us-east-1").trim(),
    endpoint: String(process.env.S3_ENDPOINT || "").trim(),
    forcePathStyle: /^(1|true|yes)$/i.test(
      String(process.env.S3_FORCE_PATH_STYLE || "").trim()
    ),
    accessKeyId: String(process.env.S3_ACCESS_KEY_ID || "").trim(),
    secretAccessKey: String(process.env.S3_SECRET_ACCESS_KEY || "").trim(),
    serverSideEncryption: (() => {
      const raw = String(process.env.S3_SERVER_SIDE_ENCRYPTION || "AES256")
        .trim()
        .toLowerCase();
      if (raw === "none" || raw === "off") return "none";
      if (raw === "aws:kms" || raw === "kms") return "aws:kms";
      return "AES256";
    })(),
    kmsKeyId: String(process.env.KMS_KEY_ID || "").trim(),
    sendChecksum: !/^(0|false|no)$/i.test(
      String(process.env.S3_SEND_CHECKSUM || "true").trim()
    ),
  };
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

export async function migrateLocalTreeToS3({
  root = STORAGE_ROOT,
  purposes = PURPOSES,
  driver,
  apply = APPLY,
  now = new Date(),
} = {}) {
  const totals = {
    scanned: 0,
    uploaded: 0,
    skipped: 0,
    failed: 0,
    dryRun: !apply,
  };

  for (const purpose of purposes) {
    const purposeDir = path.join(root, purpose);
    const files = await listFilesRecursive(purposeDir);
    for (const abs of files) {
      totals.scanned += 1;
      const relative = path.relative(root, abs).split(path.sep).join("/");
      const leaf = path.basename(abs);
      const objectKey = relative;
      try {
        const { sha256, sizeBytes } = await fingerprintFile(abs);
        const existing = await StoredFilesMongoose.findOne({
          objectKey,
        }).lean();
        if (existing?.storageDriver === "s3" && existing?.migratedAt) {
          totals.skipped += 1;
          continue;
        }
        if (!apply) {
          console.log(`[dry-run] subiría ${relative} (${sizeBytes} B)`);
          totals.uploaded += 1;
          continue;
        }
        const put = await driver.putObject({
          key: objectKey,
          filePath: abs,
          contentType: "application/octet-stream",
          sha256,
          sizeBytes,
        });
        const head = await driver.headObject(objectKey);
        if (!head?.exists) {
          throw new Error("HeadObject no encontró el objeto tras subir.");
        }
        if (Number(head.contentLength) !== Number(sizeBytes)) {
          throw new Error("tamaño distinto tras migrar");
        }
        const okHash = await verifyFileSha256(abs, sha256);
        if (!okHash) throw new Error("hash local inválido antes de migrar");
        if (
          head.checksumSHA256 &&
          head.checksumSHA256.toLowerCase() !== sha256.toLowerCase()
        ) {
          throw new Error("ChecksumSHA256 distinto tras migrar");
        }

        await StoredFilesMongoose.findOneAndUpdate(
          { objectKey },
          {
            $set: {
              purpose,
              objectKey,
              leaf,
              webPath: webPathForPurposeLeaf(purpose, leaf),
              originalName: leaf,
              mimeType: "application/octet-stream",
              sizeBytes,
              sha256,
              storageDriver: "s3",
              serverSideEncryption: put.serverSideEncryption || "",
              migratedAt: now,
              migratedFrom: "local",
            },
          },
          { upsert: true, new: true }
        );

        await recordCustody({
          action: "migrate",
          entityType: "storedFile",
          entityId: objectKey,
          evidenceUrl: webPathForPurposeLeaf(purpose, leaf),
          afterHash: sha256,
          actorEmail: "system@migrate",
          actorRole: "system",
          actorUserId: "",
        });
        totals.uploaded += 1;
        console.log(`[ok] migrado ${relative}`);
      } catch (error) {
        totals.failed += 1;
        console.error(`[fail] ${relative}: ${error.message}`);
      }
    }
  }

  return totals;
}

async function main() {
  const config = envConfig();
  if (!config.bucket) {
    console.error("Definí S3_BUCKET (y S3_REGION / S3_ENDPOINT si aplica).");
    process.exit(1);
  }
  const mongoUri = resolveMongoUri();
  await mongoose.connect(mongoUri);
  const driver = createS3Driver(config);
  const totals = await migrateLocalTreeToS3({ driver, apply: APPLY });
  console.log(JSON.stringify(totals, null, 2));
  if (!APPLY) {
    console.log(
      "Dry-run por defecto. Para aplicar: STORAGE_MIGRATE_APPLY=true"
    );
  }
  await mongoose.disconnect();
}

const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(fileURLToPath(import.meta.url));

if (isDirect) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
