import { Schema, model } from "mongoose";
import { EVIDENCE_SHA256_PATTERN } from "./evidenceFile.schema.js";

const storedFileSchema = new Schema(
  {
    purpose: { type: String, required: true, trim: true, index: true },
    objectKey: { type: String, required: true, trim: true, unique: true },
    leaf: { type: String, required: true, trim: true, index: true },
    webPath: { type: String, required: true, trim: true, index: true },
    originalName: { type: String, default: "", trim: true },
    mimeType: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    sha256: { type: String, required: true, match: EVIDENCE_SHA256_PATTERN },
    ownerUserId: { type: String, default: "", trim: true, index: true },
    ownerEmail: { type: String, default: "", trim: true },
    unitCode: { type: String, default: "", trim: true, index: true },
    division: { type: String, default: "", trim: true, index: true },
    relativePath: { type: String, default: "", trim: true },
    storageDriver: {
      type: String,
      enum: ["local", "s3"],
      required: true,
      default: "local",
    },
    serverSideEncryption: { type: String, default: "", trim: true },
    voidedAt: { type: Date, default: null },
    migratedAt: { type: Date, default: null },
    migratedFrom: { type: String, default: "", trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

storedFileSchema.index({ ownerUserId: 1, createdAt: 1 });
storedFileSchema.index({ purpose: 1, leaf: 1 });
storedFileSchema.index({ purpose: 1, unitCode: 1, division: 1, voidedAt: 1 });

export const StoredFilesMongoose = model("storedFiles", storedFileSchema);
