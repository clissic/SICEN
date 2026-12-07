import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { logger } from "../utils/logger.js";
import { getEvidencePackageSigning } from "../utils/evidencePackageSigning.js";

const MESSAGE_TOO_MANY_REQUESTS =
  "Demasiados intentos desde esta IP. Intentá nuevamente más tarde.";

const MESSAGE_PACKAGE_RATE_LIMIT =
  "Demasiadas operaciones de paquete de evidencia. Probá de nuevo más tarde.";

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, msg: MESSAGE_TOO_MANY_REQUESTS },
  handler(req, res) {
    logger.warning(
      `Rate limit excedido en login — IP: ${req.ip}, email intento: ${req.body?.email || "sin email"}`
    );
    return res.status(429).json({ ok: false, msg: MESSAGE_TOO_MANY_REQUESTS });
  },
  keyGenerator(req) {
    const ip = ipKeyGenerator(req);
    const email = req.body?.email
      ? String(req.body.email).trim().toLowerCase()
      : "";
    return `${ip}:${email}`;
  },
  skip(req) {
    return !req.body?.email || !req.body?.password;
  },
});

export const passwordRecoveryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, msg: MESSAGE_TOO_MANY_REQUESTS },
  handler(req, res) {
    logger.warning(
      `Rate limit excedido en recuperación de contraseña — IP: ${req.ip}, email intento: ${req.body?.email || "sin email"}`
    );
    return res.status(429).json({ ok: false, msg: MESSAGE_TOO_MANY_REQUESTS });
  },
  keyGenerator(req) {
    const ip = ipKeyGenerator(req);
    const email = req.body?.email
      ? String(req.body.email).trim().toLowerCase()
      : "";
    return `${ip}:${email}`;
  },
  skip(req) {
    return !req.body?.email;
  },
});

function evidencePackageLimiterOptions() {
  let max = 5;
  let windowMs = 15 * 60 * 1000;
  try {
    const signing = getEvidencePackageSigning();
    max = signing.rateLimitMax;
    windowMs = signing.rateLimitWindowMs;
  } catch {
    /* defaults */
  }
  return { max, windowMs };
}

const packageLimiterOpts = evidencePackageLimiterOptions();

export const evidencePackageRateLimiter = rateLimit({
  windowMs: packageLimiterOpts.windowMs,
  max: packageLimiterOpts.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, msg: MESSAGE_PACKAGE_RATE_LIMIT },
  handler(req, res) {
    logger.warning(
      `Rate limit excedido en paquete de evidencia — IP: ${req.ip}, user: ${req.user?.email || "sin usuario"}`
    );
    return res.status(429).json({ ok: false, msg: MESSAGE_PACKAGE_RATE_LIMIT });
  },
  keyGenerator(req) {
    const ip = ipKeyGenerator(req);
    const userId =
      req.user?._id != null
        ? String(req.user._id)
        : String(req.user?.email || "")
            .trim()
            .toLowerCase();
    return `${ip}:${userId}`;
  },
});
