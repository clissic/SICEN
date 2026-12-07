import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    provider: {
      type: String,
      required: true,
      enum: ["skylight", "gfw"],
      index: true,
    },
    endpoint: { type: String, required: true, trim: true },
    params: { type: Schema.Types.Mixed, default: {} },
    raw: { type: String, required: true },
    rawSha256: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/,
    },
    linkedKind: { type: String, default: "", trim: true },
    linkedId: { type: String, default: "", trim: true },
    receivedAt: { type: Date, required: true, index: true },
    pinned: { type: Boolean, default: false, index: true },
    pinLabel: { type: String, default: "", trim: true },
    pinnedAt: { type: Date, default: null },
    pinnedBy: { type: String, default: "", trim: true },
    expireAt: { type: Date, default: null, index: true },
  },
  { timestamps: false, versionKey: false }
);

schema.index({ provider: 1, receivedAt: 1 });
schema.index(
  { expireAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { pinned: false } }
);

export const ProviderResponseMongoose = model("providerResponses", schema);
