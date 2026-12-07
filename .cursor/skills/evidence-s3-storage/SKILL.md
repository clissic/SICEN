---
name: evidence-s3-storage
description: >-
  Driver de almacenamiento de evidencia SICEN (local o S3/compatible), keys
  purpose/userId/fecha/uuid, URLs firmadas, SSE configurable, metadatos en
  Mongo, migración dry-run. Usar al tocar uploads de pruebas/PDF, /api/files,
  STORAGE_DRIVER, MinIO/Garage o el script migrate:storage-s3.
---

# Almacenamiento de evidencia (local | S3)

## Piezas

| Pieza | Path |
|---|---|
| Config | `STORAGE_DRIVER`, `S3_*` en `env.config.js` / `.env.example` |
| Facade | `services/storage/storage.service.js` |
| Drivers | `local.driver.js`, `s3.driver.js` |
| Keys | `objectKey.js` → `purpose/userId/YYYY/MM/DD/uuid.ext` |
| Metadatos | `DAO/models/mongoose/storedFiles.mongoose.js` |
| Commit post-multer | `storedFiles.service.js` (`commitUploadedFilesOrRespond`) |
| Descarga | `files.controller.js` (local `sendFile` / S3 redirect firmado + custodia) |
| Migración | `npm run migrate:storage-s3` (dry-run; `STORAGE_MIGRATE_APPLY=true`) |
| Ejemplo MinIO | `docker-compose.s3-example.yml` (aparte del compose principal) |

## Reglas

1. Default **`local`**: disco en `SICEN-back/storage/` como siempre.
2. Con **`s3`**: subida proxied por el back; descarga con URL firmada 10–15 min; **nunca** URL pública.
3. Cifrado: `S3_SERVER_SIDE_ENCRYPTION=AES256|aws:kms|none`. Si el endpoint no soporta SSE o `ChecksumSHA256`, se reintenta sin eso, se conserva el SHA-256 propio y se loguea **warning**.
4. Key **nunca** usa el nombre del usuario; Mongo guarda metadatos (nombre original, mime, size, key, dueño, propósito, fechas, hash).
5. Sin SVG. Magic bytes + MIME + tamaño + cuota diaria (`STORAGE_UPLOADS_PER_USER_PER_DAY`).
6. Tras PutObject, **HeadObject** debe coincidir en tamaño (y checksum si el server lo devuelve) antes de persistir metadatos.
7. Versiones previas / anuladas se conservan en el bucket (no `unlink` de evidencia). Activar Versioning + Object Lock (governance) en el bucket el día del deploy.
8. Únicas deps nuevas: `@aws-sdk/client-s3` y `@aws-sdk/s3-request-presigner`.

## Antipatrones

- ❌ Credenciales reales en el repo o en el compose de ejemplo
- ❌ Crear buckets / llamar AWS desde el agente o CI de desarrollo
- ❌ Servir el bucket en público o con ACL abierta
- ❌ Confiar en el MIME del cliente sin magic bytes

## Paquete exportable

Skill `evidence-package-pattern` (el ZIP puede vivir en el mismo driver
local/S3 bajo el propósito `evidencePackages`).

Doc de producto: `docs/dominio-maritimo-y-evidencia-digital.md`.
