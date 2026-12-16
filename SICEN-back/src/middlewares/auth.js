import { userService } from "../services/users.service.js";
import { findActiveSessionByJti } from "../services/authSessions.service.js";
import { logger } from "../utils/logger.js";
import { verifyAccessToken } from "../utils/jwt.util.js";
import { isMfaChallengePayload } from "../utils/mfaJwt.util.js";

export function toPublicUser(doc) {
  if (!doc) return null;
  const u = doc.toObject ? doc.toObject() : { ...doc };
  delete u.password;
  const mfaEnabled = u.mfa?.enabled === true;
  delete u.mfa;
  u.mfaEnabled = mfaEnabled;
  return u;
}

function rejectMfaChallengeToken(res) {
  return res.status(401).json({
    ok: false,
    msg: "Debe completar la verificación en dos pasos.",
    code: "MFA_CHALLENGE",
  });
}

function bearerToken(req) {
  const h = req.headers.authorization;
  if (!h || typeof h !== "string" || !h.startsWith("Bearer ")) {
    return null;
  }
  return h.slice(7).trim();
}

async function resolveAccessUser(payload, res) {
  const { sub, tv, jti } = payload;
  if (!jti) {
    return res.status(401).json({
      ok: false,
      msg: "Su sesión ya no es válida. Inicie sesión nuevamente.",
      code: "SESSION_REQUIRED",
    });
  }
  const userDoc = await userService.findById(sub);
  if (!userDoc) {
    return res.status(401).json({
      ok: false,
      msg: "Usuario del token no encontrado.",
    });
  }
  const userTokenVersion = Number(userDoc.tokenVersion) || 0;
  const tokenTv = Number(tv) || 0;
  if (tokenTv !== userTokenVersion) {
    logger.info(
      `auth: token revocado (tv=${tokenTv}, user tv=${userTokenVersion}) para ${userDoc.email}`
    );
    return res.status(401).json({
      ok: false,
      msg: "Su sesión fue cerrada. Por favor, inicie sesión nuevamente.",
    });
  }
  const session = await findActiveSessionByJti(jti);
  if (!session) {
    logger.info(
      `auth: sesión revocada o inexistente (jti=${jti}) para ${userDoc.email}`
    );
    return res.status(401).json({
      ok: false,
      msg: "Su sesión fue cerrada. Por favor, inicie sesión nuevamente.",
      code: "SESSION_REVOKED",
    });
  }
  if (String(session.userId) !== String(userDoc._id)) {
    return res.status(401).json({
      ok: false,
      msg: "Sesión inválida.",
    });
  }
  return {
    user: toPublicUser(userDoc),
    jti: String(jti),
  };
}

export async function optionalJwt(req, res, next) {
  try {
    const token = bearerToken(req);
    if (!token) {
      req.user = null;
      req.sessionJti = null;
      return next();
    }
    const payload = verifyAccessToken(token);
    if (isMfaChallengePayload(payload)) {
      return rejectMfaChallengeToken(res);
    }
    const resolved = await resolveAccessUser(payload, res);
    if (res.headersSent) return;
    req.user = resolved.user;
    req.sessionJti = resolved.jti;
    return next();
  } catch (e) {
    logger.info("optionalJwt: " + e.message);
    return res.status(401).json({
      ok: false,
      msg: "Token inválido o expirado.",
    });
  }
}

export async function checkLogin(req, res, next) {
  try {
    const token = bearerToken(req);
    if (!token) {
      return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
    }
    const payload = verifyAccessToken(token);
    if (isMfaChallengePayload(payload)) {
      return rejectMfaChallengeToken(res);
    }
    const resolved = await resolveAccessUser(payload, res);
    if (res.headersSent) return;
    req.user = resolved.user;
    req.sessionJti = resolved.jti;
    return next();
  } catch (e) {
    logger.info("checkLogin: " + e.message);
    return res.status(401).json({
      ok: false,
      msg: "Token inválido o expirado.",
    });
  }
}

export function checkAdmin(req, res, next) {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
  }
  if (user.role !== "admin" && user.role !== "superAdmin") {
    return res.status(403).json({
      ok: false,
      msg: `Se requiere rol de administrador. Su rol actual es ${user.role}.`,
    });
  }
  return next();
}

export function checkSelfOrAdmin(req, res, next) {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
  }
  const targetId = req.params.id;
  if (targetId == null || targetId === "") {
    return res.status(400).json({ ok: false, msg: "ID requerido." });
  }
  const isAdmin = user.role === "admin" || user.role === "superAdmin";
  const sameUser = String(user._id) === String(targetId);
  if (isAdmin || sameUser) {
    return next();
  }
  logger.info("checkSelfOrAdmin: acceso denegado a usuario ajeno");
  return res.status(403).json({
    ok: false,
    msg: "No está autorizado a consultar los datos de este usuario.",
  });
}

const FINE_MODIFY_ROLES = new Set(["admin", "superAdmin", "contable"]);

export function checkUserTutorial(req, res, next) {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
  }
  if (user.userTutorial === true) {
    return next();
  }
  return res.status(403).json({
    ok: false,
    code: "USER_TUTORIAL_REQUIRED",
    msg:
      'Para utilizar el sistema debe completar el curso "Manual usuario", disponible en las opciones del menú ubicado debajo de sus datos personales.',
  });
}

export function checkAdminOrContable(req, res, next) {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ ok: false, msg: "Debe iniciar sesión." });
  }
  if (FINE_MODIFY_ROLES.has(user.role)) {
    return next();
  }
  return res.status(403).json({
    ok: false,
    msg: "No tiene permisos para operar sobre multas vehiculares.",
  });
}
