import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    mmsi: { type: String, required: true, trim: true, index: true },
    gapStartedAt: { type: Date, required: true },
    gapEndedAt: { type: Date, required: true },
    gapMinutes: { type: Number, required: true, min: 0 },
    thresholdMinutes: { type: Number, required: true, min: 1 },
    beforeSource: { type: String, default: "", trim: true },
    afterSource: { type: String, default: "", trim: true },
    receivedAt: { type: Date, required: true, index: true },
    pinned: { type: Boolean, default: false, index: true },
    pinLabel: { type: String, default: "", trim: true },
    pinnedAt: { type: Date, default: null },
    pinnedBy: { type: String, default: "", trim: true },
    expireAt: { type: Date, default: null, index: true },
  },
  { timestamps: false, versionKey: false }
);

schema.index({ mmsi: 1, gapEndedAt: 1 });
schema.index(
  { expireAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { pinned: false } }
);

export const AisSignalGapMongoose = model("aisSignalGaps", schema);
