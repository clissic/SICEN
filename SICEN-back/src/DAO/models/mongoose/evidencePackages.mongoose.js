import { Schema, model } from "mongoose";
import { EVIDENCE_PACKAGE_CASE_TYPES } from "../../../constants/evidencePackage.js";

const schema = new Schema(
  {
    packageId: { type: String, required: true, unique: true, index: true },
    entityType: {
      type: String,
      required: true,
      enum: EVIDENCE_PACKAGE_CASE_TYPES,
      index: true,
    },
    entityId: { type: String, required: true, index: true },
    generatedAt: { type: Date, required: true },
    generatedByEmail: { type: String, default: "", trim: true },
    generatedByRole: { type: String, default: "", trim: true },
    generatedByUserId: { type: String, default: "", trim: true },
    sicenCommit: { type: String, default: "", trim: true },
    storageKey: { type: String, default: "", trim: true },
    localPath: { type: String, default: "", trim: true },
    zipSha256: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/,
    },
    sizeBytes: { type: Number, required: true, min: 0 },
    downloadExpiresAt: { type: Date, required: true, index: true },
    signingAlg: { type: String, default: "ed25519" },
    keyVersion: { type: String, default: "v1" },
    manifestSummary: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: false, versionKey: false }
);

schema.index({ downloadExpiresAt: 1 }, { expireAfterSeconds: 0 });

export const EvidencePackageMongoose = model("evidencePackages", schema);
