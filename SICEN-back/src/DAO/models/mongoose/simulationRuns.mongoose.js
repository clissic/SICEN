import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    kind: {
      type: String,
      required: true,
      enum: ["hc", "sar"],
      index: true,
    },
    jobId: { type: String, required: true, trim: true, unique: true },
    input: { type: Schema.Types.Mixed, required: true },
    result: { type: Schema.Types.Mixed, default: null },
    resultSha256: {
      type: String,
      default: "",
      match: /^$|^[a-f0-9]{64}$/,
    },
    simulatorVersion: { type: String, default: "", trim: true },
    engine: { type: String, default: "", trim: true },
    seed: { type: Schema.Types.Mixed, default: null },
    forcing: { type: Schema.Types.Mixed, default: null },
    requestedBy: { type: String, default: "", trim: true },
    requestedByUserId: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["done", "error"],
      required: true,
    },
    error: { type: String, default: "", trim: true },
    createdAt: { type: Date, required: true, index: true },
    completedAt: { type: Date, required: true },
    pinned: { type: Boolean, default: false, index: true },
    pinLabel: { type: String, default: "", trim: true },
    pinnedAt: { type: Date, default: null },
    pinnedBy: { type: String, default: "", trim: true },
    expireAt: { type: Date, default: null, index: true },
  },
  { timestamps: false, versionKey: false }
);

schema.index(
  { expireAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { pinned: false } }
);

export const SimulationRunMongoose = model("simulationRuns", schema);
