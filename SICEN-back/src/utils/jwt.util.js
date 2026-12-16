import jwt from "jsonwebtoken";
import env from "../config/env.config.js";

export function signAccessToken(userId, tokenVersion = 0, jti) {
  const payload = {
    sub: String(userId),
    tv: Number(tokenVersion) || 0,
  };
  if (jti) {
    payload.jti = String(jti);
  }
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
