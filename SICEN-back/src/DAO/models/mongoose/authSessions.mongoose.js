import { Schema, model } from "mongoose";

const schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "users",
      required: true,
      index: true,
    },
    jti: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    userAgent: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    ip: {
      type: String,
      default: "",
      trim: true,
      maxlength: 64,
    },
  },
  { versionKey: false }
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthSessionMongoose = model("auth-sessions", schema);
