---
name: custody-chain-pattern
description: Cadena de custodia append-only de evidencia en SICEN (CustodyAuditLog, hash SHA-256 encadenado, verificación, registro de upload/view/download/edit/replace/void/approve/cancel, vista admin). Usar al tocar evidencias, multas, inspecciones, /api/files, solicitudes con documentos, o al agregar una acción que deba quedar auditada para causas/sumarios.
---

# Cadena de custodia (UNODC MDA pp. 51-52)

Cada acceso o cambio de evidencia deja una entrada **append-only** en Mongo.
La cadena enlaza `prevEntryHash` → `entryHash` (SHA-256 con `node:crypto`).
No hay endpoints ni hooks de update/delete sobre el log.

## Piezas

| Pieza | Path |
|---|---|
| Constantes | `SICEN-back/src/constants/custody.js` |
| Append + verify | `SICEN-back/src/utils/custodyAudit.js` |
| Modelo | `DAO/models/mongoose/custodyAuditLog.mongoose.js` |
| API admin | `GET /api/custody/entity/:type/:id`, `GET /api/custody/verify` |
| Script | `npm run verify:custody` |
| Vista | `SICEN-front/src/pages/CustodyHistoryPage.jsx` (`/evidencia-digital/custodia`; menú Áreas de Gestión → Evidencia digital). El historial incluye `subject`: ficha del buque, vehículo o persona antes de las tablas. |

## Qué registrar

Usar `recordCustodyFromReq(req, partial)` o `recordCustody(...)`.

Acciones: `upload`, `view`, `download`, `create`, `edit`, `replace`,
`remove`, `void`, `approve`, `cancel`, `reject`, `pin`, `unpin`,
`migrate`, `export`.

Entidades: `carFine`, `shipFine`, `personalFine`, `vesselInspection`,
`seafarerLinkRequest`, `vesselAdminRequest`, `evidenceFile`,
`aisRawMessage`, `aisSignalGap`, `providerResponse`, `simulationRun`,
`originPin`, `storedFile`, `evidencePackage`.

Doc de producto (MDA / UNODC): `docs/dominio-maritimo-y-evidencia-digital.md`.

Campos: actor (email/rol/id), acción, entidad, fecha UTC del servidor, IP,
user-agent, `beforeHash`/`afterHash` y `evidenceUrl` cuando aplique.
**Nunca** bodies, contraseñas, tokens ni datos sensibles.

## Versiones de archivo

Al reemplazar o retirar una prueba/PDF no se borra el archivo: se archiva
como `*.prev-<timestamp>-<id>.*` y el registro viejo va a
`fine_proves_previous` / `inspectionPDFPrevious` con su SHA-256.

Helper: `utils/fineProveVersioning.js` + `archiveStoredInspectionPdf`.

## Reglas

1. El modelo bloquea `update*` / `delete*` / `save` de docs existentes.
2. Solo `admin` / `superAdmin` leen el historial.
3. Verificar con `verifyCustodyChain()` o el script; la UI muestra si la
   cadena está intacta y si los hashes de disco coinciden.
4. Cancelar solicitudes **no** borra identity/proof; aprueba/cancela sí loguea.
5. Borrar un buque se **bloquea** si tiene inspecciones (custodia del vínculo).

## Antipatrones

- Reintroducir `unlink` al reemplazar evidencias.
- Exponer PUT/PATCH/DELETE sobre `/api/custody`.
- Empujar el documento completo de la multa a `users.fines` (ya no se duplica;
  al anular se hace `$pull` de copias viejas).

## Ejemplos vivos

- `files.controller.js` (view/download de evidencia)
- `carFines.controller.js` (upload/replace/void)
- `vesselInspections.service.js` (replace PDF / void)
- `seafarerLinks.service.js` / `vesselAdmin.service.js` (cancel/approve)
- `CustodyHistoryPage.jsx`
