---
name: evidence-integrity-pattern
description: Integridad de evidencia en SICEN (huella SHA-256 de archivos subidos, verificación contra el hash, anulación en lugar de borrado con motivo/autor/fecha UTC, fecha UTC de multas, backfill idempotente). Usar al agregar un upload que sea evidencia, al tocar multas o inspecciones, al pensar en un borrado de registros de evidencia, o al agregar un listado que deba excluir anuladas.
---

# Integridad de evidencia (UNODC MDA y evidencia digital)

SICEN sostiene evidencia en causas judiciales y sumarios. Regla base: **la
evidencia no se borra de la base ni del disco por el flujo normal; se anula**.

## Huella SHA-256 de archivos

Helper: `SICEN-back/src/utils/evidenceHash.js` (solo `node:crypto`).

| Función | Uso |
|---|---|
| `fingerprintFile(ruta)` | `{ sha256, sizeBytes }` leyendo en streaming. |
| `verifyFileSha256(ruta, hash)` | `true` solo si el archivo existe y coincide. |
| `attachEvidenceOrRespond(files, email, res)` | En el middleware de upload, después de validar magic bytes: deja `file.evidence` (hash, tamaño, MIME real, autor, fecha UTC). Si falla borra los temporales y responde 500. |
| `evidenceRecordsForFiles(files, urls)` | Arma `fine_proves_evidence[]` tras renombrar. |
| `evidenceRecordsAfterSlotUpdate(...)` | Reconstruye la evidencia al editar slots (keep/replace/remove). |

Esquema compartido: `DAO/models/mongoose/evidenceFile.schema.js`
(`evidenceFileSchema`, `voidFields`).

Reglas:

1. Todo upload nuevo que sea evidencia llama a `attachEvidenceOrRespond`
   **después** de la validación por magic bytes y guarda `sha256`,
   `sizeBytes`, `mimeType`, `uploadedBy`, `uploadedAt` junto al documento.
2. MIME y tamaño los mide el servidor; nunca confiar en los del cliente.
3. Hash siempre SHA-256 o mayor. Sin librerías de hashing.
4. Los campos del servidor (`voidedAt`, `voidedBy`, `voidReason`,
   `fine_proves_evidence`, `fine_datetime_utc`) no pueden llegar por el body:
   usar `omitServerManagedFields` en cualquier update que mezcle `req.body`.

## Anulación en vez de borrado

Helper: `SICEN-back/src/utils/voidRecord.js`.

- `parseVoidReason(texto)` → `{ reason }` o `{ error }` (10 a 500 caracteres).
- `voidDocument(Model, query, reason, user)` → `findOneAndUpdate` atómico solo
  sobre registros con `voidedAt: null`; devuelve `null` si ya estaba anulado.
- `voidedFilter(mode)` + `resolveVoidedMode(valor, user)`: por defecto
  `{ voidedAt: null }`; `include` / `only` solo para `admin` y `superAdmin`.
- Rutas: `GET .../findBy/number/void` y `POST .../void/:fine_number`
  (multas), `POST /api/vesselInspections/:id/void`. Nunca `DELETE` ni `GET`
  que cambie estado. Respuestas: 400 motivo/número inválido, 404, 409 ya
  anulada.
- Listados, conteos, estadísticas, "mis multas" y años de ejercicio deben
  filtrar `voidedAt: null`. El correlativo de multas **no** filtra (los
  números anulados no se reutilizan).
- Editar o cambiar el estado de un registro anulado responde 409.
- `src/noHardDelete.test.js` falla si multas o inspecciones vuelven a usar
  `deleteOne`, `findOneAndDelete`, etc.

## Frontend

- `VoidReasonModal` (Bootstrap 5, Material Symbols `block`): pide motivo,
  valida con `utils/voidReason.js` y propaga el error del servidor.
- `VoidedNotice` (alert con motivo, autor y fecha UTC) dentro de las tarjetas
  de multa; `VoidedFilterSelect` en las consultas de multas (solo admin).
- Cliente API: `carFineVoid`, `shipFineVoid`, `personalFineVoid`,
  `voidVesselInspection` (todos `POST` con `{ reason }`).
- Copy: "Anular", "Registro anulado". No confundir con el estado de negocio
  `cancelled` ("Anulada") de las multas, que es reversible.

## Fecha UTC de multas

`fine_date` y `fine_time` siguen siendo texto; el plugin
`fineDatetime.plugin.js` guarda además `fine_datetime_utc` (hora local de
Uruguay, UTC-3, convertida a UTC) al crear y al actualizar.

## Backfill de datos viejos

`npm run backfill:evidence` (`SICEN-back/scripts/backfillEvidence.js`).
Idempotente. Dry-run por defecto; `EVIDENCE_BACKFILL_APPLY=true` escribe;
`EVIDENCE_BACKFILL_VERIFY=true` re-verifica hashes. Los registros de backfill
llevan `origin: "backfill"` y `uploadedBy` vacío (la subida original no se
puede reconstruir). Nunca correrlo contra una base real sin respaldo previo.

## Versiones al editar

Reemplazar o retirar una prueba/PDF **no** borra el archivo: queda como
versión previa (`*.prev-...`) en `fine_proves_previous` /
`inspectionPDFPrevious`. Ver skill `custody-chain-pattern`.

## Datos de origen

AIS crudo, providers y simulaciones: skill `origin-data-retention`.

## Almacenamiento

Driver `local` | `s3`: skill `evidence-s3-storage`. Default local; S3/compatible con URLs firmadas, SSE configurable y migración dry-run.

## Paquete exportable

Skill `evidence-package-pattern` (ZIP firmado Ed25519, informe HTML,
verificación). **ML-DSA pendiente.**

Doc de producto (MDA / UNODC Annex D): `docs/dominio-maritimo-y-evidencia-digital.md`.

## Ejemplos vivos

- `SICEN-back/src/middlewares/carFineProvesUpload.middleware.js`
- `SICEN-back/src/controllers/carFines.controller.js` (`voidByNumber`,
  `findByNumberAndUpdate`)
- `SICEN-back/src/services/vesselInspections.service.js` (`voidInspectionById`)
- `SICEN-front/src/pages/VoidCarFinePage.jsx`, `VoidInspectionPage.jsx`
