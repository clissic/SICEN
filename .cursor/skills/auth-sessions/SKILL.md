---
name: auth-sessions
description: >-
  Sesiones JWT por jti en SICEN (colección auth-sessions, logout de una
  sesión vs logout-all con tokenVersion). Usar al tocar login, signup, MFA
  verify, logout, cambio/reset de contraseña, suspensión/baja de cuenta,
  middlewares checkLogin/optionalJwt o la UI de cerrar sesión.
---

# Sesiones de acceso (jti)

El access token vive en `localStorage` (`sicen_auth_token`). Cada emisión
crea un documento en **`auth-sessions`** y pone el **`jti`** en el JWT
junto con `sub` y `tv` (`tokenVersion`).

## Fuente de verdad

| Capa | Path |
|---|---|
| Modelo | `SICEN-back/src/DAO/models/mongoose/authSessions.mongoose.js` |
| Servicio | `SICEN-back/src/services/authSessions.service.js` |
| Firma JWT | `SICEN-back/src/utils/jwt.util.js` (`signAccessToken(userId, tv, jti)`) |
| Guards | `SICEN-back/src/middlewares/auth.js` (`req.sessionJti`) |
| HTTP | `POST /api/sessions/login\|signup\|logout\|logout-all`, MFA verify |
| Front | `AuthContext.logout` / `logoutAll`, Swal en `Layout` |

## Contrato

| Acción | Efecto |
|---|---|
| Login / signup / MFA verify / cambio de clave (reemisión) | `issueAccessSession` → JWT con `jti` + fila en `auth-sessions` |
| `POST /logout` | Revoca **solo** `req.sessionJti` (`revokedAt`) |
| `POST /logout-all` | Revoca todas + `$inc tokenVersion` |
| Reset contraseña / suspender habilitación / borrar cuenta | Revoca todas + (salvo delete) `$inc tokenVersion` |

Los guards exigen `jti` presente y sesión activa. JWT viejos sin `jti`
responden `401` (`SESSION_REQUIRED`): tras desplegar hay que re-loguear.

## Antipatrones

- ❌ Incrementar `tokenVersion` en el logout normal (echa a todos los dispositivos).
- ❌ Firmar access token sin pasar por `issueAccessSession`.
- ❌ Aceptar Bearer sin chequear `auth-sessions` (solo `tv`).

## Ejemplos vivos

- `sessions.controller.js` (`logout`, `logoutAll`, login/signup)
- `Layout.jsx` (Swal: solo este dispositivo / todos)
- Tests: `sessions.logout.test.js`, `auth.sessions.test.js`, `authSessions.service.test.js`
