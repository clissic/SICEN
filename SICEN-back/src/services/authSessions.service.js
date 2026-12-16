import crypto from "crypto";
import { AuthSessionMongoose } from "../DAO/models/mongoose/authSessions.mongoose.js";
import { UserMongoose } from "../DAO/models/mongoose/users.mongoose.js";
import env from "../config/env.config.js";
import { signAccessToken } from "../utils/jwt.util.js";
import { expiresInToMs } from "../utils/jwtExpires.util.js";
import { logger } from "../utils/logger.js";

function newJti() {
  return crypto.randomUUID();
}

export async function issueAccessSession(user, meta = {}) {
  const jti = newJti();
  const tokenVersion = Number(user.tokenVersion) || 0;
  const expiresAt = new Date(Date.now() + expiresInToMs(env.jwtExpiresIn));
  await AuthSessionMongoose.create({
    userId: user._id,
    jti,
    expiresAt,
    userAgent: String(meta.userAgent || "").slice(0, 300),
    ip: String(meta.ip || "").slice(0, 64),
  });
  const token = signAccessToken(user._id, tokenVersion, jti);
  return { token, jti, expiresAt };
}

export async function findActiveSessionByJti(jti) {
  if (!jti) return null;
  const session = await AuthSessionMongoose.findOne({ jti: String(jti) });
  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt && session.expiresAt.getTime() <= Date.now()) {
    return null;
  }
  return session;
}

export async function revokeSessionByJti(jti) {
  if (!jti) return { modifiedCount: 0 };
  const result = await AuthSessionMongoose.updateOne(
    { jti: String(jti), revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  return result;
}

export async function revokeAllSessionsForUser(userId) {
  if (!userId) return { modifiedCount: 0 };
  const result = await AuthSessionMongoose.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  return result;
}

export async function revokeAllSessionsAndBumpTokenVersion(userId) {
  await revokeAllSessionsForUser(userId);
  const updated = await UserMongoose.findOneAndUpdate(
    { _id: userId },
    { $inc: { tokenVersion: 1 } },
    { new: true }
  );
  return updated;
}

export async function revokeAllSessionsForUserQuiet(userId, reason) {
  try {
    await revokeAllSessionsForUser(userId);
  } catch (err) {
    logger.error(
      `revokeAllSessionsForUserQuiet (${reason || "n/a"}): ${err?.message || err}`
    );
  }
}
