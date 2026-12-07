import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    source: {
      type: String,
      required: true,
      enum: ["nmea-udp", "aisstream", "skylight", "gfw"],
      index: true,
    },
    raw: { type: String, required: true },
    rawSha256: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/,
    },
    mmsi: { type: String, default: "", trim: true, index: true },
    messageTime: { type: Date, default: null },
    receivedAt: { type: Date, required: true, index: true },
    pinned: { type: Boolean, default: false, index: true },
    pinLabel: { type: String, default: "", trim: true },
    pinnedAt: { type: Date, default: null },
    pinnedBy: { type: String, default: "", trim: true },
    expireAt: { type: Date, default: null, index: true },
  },
  { timestamps: false, versionKey: false }
);

schema.index({ mmsi: 1, receivedAt: 1 });
schema.index(
  { expireAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { pinned: false } }
);

export const AisRawMessageMongoose = model("aisRawMessages", schema);
