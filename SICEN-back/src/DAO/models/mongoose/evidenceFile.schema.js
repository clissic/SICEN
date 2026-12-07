import { Schema } from "mongoose";

export const EVIDENCE_SHA256_PATTERN = /^[a-f0-9]{64}$/;

export const evidenceFileSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    sha256: { type: String, required: true, match: EVIDENCE_SHA256_PATTERN },
    sizeBytes: { type: Number, required: true, min: 0 },
    mimeType: { type: String, required: true, trim: true },
    uploadedBy: { type: String, default: "", trim: true },
    uploadedAt: { type: Date, required: true },
    origin: { type: String, enum: ["upload", "backfill"], default: "upload" },
    storageKey: { type: String, default: "", trim: true },
    originalName: { type: String, default: "", trim: true },
  },
  { _id: false }
);

export const previousEvidenceFileSchema = new Schema(
  {
    url: { type: String, required: true, trim: true },
    sha256: { type: String, required: true, match: EVIDENCE_SHA256_PATTERN },
    sizeBytes: { type: Number, required: true, min: 0 },
    mimeType: { type: String, required: true, trim: true },
    uploadedBy: { type: String, default: "", trim: true },
    uploadedAt: { type: Date, required: true },
    origin: { type: String, enum: ["upload", "backfill"], default: "upload" },
    storageKey: { type: String, default: "", trim: true },
    originalName: { type: String, default: "", trim: true },
    supersededAt: { type: Date, required: true },
    supersededBy: { type: String, default: "", trim: true },
    reason: { type: String, enum: ["replace", "remove"], required: true },
  },
  { _id: false }
);

export const voidFields = {
  voidedAt: { type: Date, default: null, index: true },
  voidedBy: { type: String, default: "", trim: true },
  voidReason: { type: String, default: "", trim: true },
};
