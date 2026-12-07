import { Schema, model } from "mongoose";
import {
  CUSTODY_ACTIONS,
  CUSTODY_ENTITY_TYPES,
} from "../../../constants/custody.js";

const APPEND_ONLY_MESSAGE =
  "El registro de custodia es append-only: no se puede modificar ni borrar.";

function rejectMutation() {
  throw new Error(APPEND_ONLY_MESSAGE);
}

const schema = new Schema(
  {
    sequence: { type: Number, required: true, unique: true, min: 1 },
    prevEntryHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    entryHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    at: { type: Date, required: true, index: true },
    actorEmail: { type: String, default: "", trim: true },
    actorRole: { type: String, default: "", trim: true },
    actorUserId: { type: String, default: "", trim: true },
    action: { type: String, required: true, enum: CUSTODY_ACTIONS },
    entityType: { type: String, required: true, enum: CUSTODY_ENTITY_TYPES },
    entityId: { type: String, required: true, trim: true, index: true },
    evidenceUrl: { type: String, default: "", trim: true },
    beforeHash: { type: String, default: "", trim: true },
    afterHash: { type: String, default: "", trim: true },
    ip: { type: String, default: "", trim: true },
    userAgent: { type: String, default: "", trim: true },
  },
  { timestamps: false, versionKey: false }
);

schema.index({ entityType: 1, entityId: 1, sequence: 1 });

schema.pre("save", function blockUpdateSave() {
  if (!this.isNew) rejectMutation();
});

for (const hook of [
  "updateOne",
  "updateMany",
  "findOneAndUpdate",
  "replaceOne",
  "findOneAndReplace",
  "deleteOne",
  "deleteMany",
  "findOneAndDelete",
  "findOneAndRemove",
]) {
  schema.pre(hook, rejectMutation);
}

export const CustodyAuditLogMongoose = model("custodyAuditLogs", schema);
