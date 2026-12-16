---
name: authenticated-uploads
description: >-
  Archivos subidos en SICEN servidos por GET /api/files/:type/:filename con
  JWT, roles/unidad y magic bytes (no express.static público). Usar al mostrar
  avatares, pruebas de multas, PDFs de inspecciones o procedimientos de unidad,
  al agregar un tipo de upload, o al tocar multer / CSP / el volumen Docker de
  storage.
---

# Uploads autenticados

Los archivos en `SICEN-back/storage/` **no** se sirven con `express.static`.
El front pide el binario con `Authorization: Bearer` y lo muestra como
object URL (`blob:`). Las rutas legacy `/files/units/...` responden **404**.

## Piezas

| Pieza | Path |
|---|---|
| Ruta | `GET /api/files/:type/:filename` (`files.router.js`) |
| Guard + roles/unidad | `files.controller.js` + `checkLogin` |
| Magic bytes | `utils/fileValidation.js` (`file-type`) en cada multer |
| Front fetch→blob | `hooks/useAuthenticatedFile.jsx` |
| Conversión de URL | `utils/authenticatedFileUrl.js` |
| CSP | `middlewares/securityHeaders.js` (`imgSrc`/`frameSrc` + `blob:`) |
| Volumen Docker | `docker-compose.yml` → `./SICEN-back/storage:/app/storage:rw` |
| Migración units | `npm run migrate:unit-files` (`UNIT_FILES_MIGRATE_APPLY=true`) |

## Tipos y roles

| `type` | Acceso |
|---|---|
| `avatars` | cualquier usuario autenticado |
| `carFineProves` | admin / superAdmin / contable |
| `shipFineProves` | admin / superAdmin |
| `personalFineProves` | admin / superAdmin |
| `inspectionsERP` | cualquier usuario autenticado |
| `unitProcedimientos` | misma unidad (`unitCode`) que el metadato en Mongo |

La BD sigue guardando paths `/uploads/<type>/<filename>`; el helper
`toAuthenticatedFileUrl` los traduce a `/api/files/...`.

## Reglas obligatorias

1. **No reintroducir** `app.use("/uploads/...", express.static(...))` ni servir
   `public/files/units` como estático.
2. **UI**: `<AuthenticatedImage>` para fotos y
   `<AuthenticatedDownloadLink>` para descargas/previews. Nunca
   `<img src={url}>` ni `<a href={url}>` crudos sobre `/uploads/` o
   `/api/files/` (el browser no manda el JWT).
3. **URLs públicas** (`/img/...`, `public/files/OSERP`, Anexo D UNODC) no
   pasan por `/api/files`: son material de referencia, no uploads de usuario.
4. **Express 5**: la ruta usa params nombrados `/:type/:filename`. Prohibido `*` suelto.
5. **CSP**: `img-src` y `frame-src` con `blob:`; `object-src 'none'`;
   `connect-src 'self'` para el `fetch`. Ver `http-security-hardening`.
6. **Docker**: rootfs read-only; los uploads viven en el volumen
   `/app/storage`. `ensure*DirSync()` crea las subcarpetas al arrancar.
7. **Validar magic bytes** en el multer (JPEG / PDF / etc.) y borrar el
   archivo si no coincide. Sin SVG.
8. **Procedimientos**: subida vía `unit-files` + commit a storage/Mongo
   (`unitCode`, `division`, `relativePath`). Listado desde Mongo.

## S3 / compatible

Con `STORAGE_DRIVER=s3`, `GET /api/files/:type/:filename` redirige a una URL firmada
(tras auth + permisos) para evidencia y `unitProcedimientos`. Ver skill
`evidence-s3-storage`. En `local` el flujo sigue siendo `sendFile` desde disco.

## Antipatrones

- ❌ Servir `storage/` o `public/files/units` como estático público
- ❌ `<img src="/uploads/avatars/...">` o iframe a `/api/files/...`
- ❌ Wildcards Express 4 (`app.get("*")`) para el fallback SPA o files
- ❌ Guardar el filename original como leaf en disco (usar UUID)
- ❌ URLs públicas del bucket o ACL abierta
- ❌ Exponer rutas de filesystem en copys de UI

## Template UI

```jsx
import { AuthenticatedImage, AuthenticatedDownloadLink } from "../hooks/useAuthenticatedFile.jsx";
import { isProtectedFileUrl } from "../utils/authenticatedFileUrl.js";

<AuthenticatedImage src={user.avatar} alt="perfil" />

<AuthenticatedDownloadLink href={inspection.inspectionPDF} download="Inspeccion.pdf">
  Descargar PDF
</AuthenticatedDownloadLink>
```

## Ejemplos vivos

- `CarFineCard` / `ShipFineCard` / `PersonalFineCard` / `CarFineProveViewer`
- `HomePage` (avatar) y `InspectionCompletionModal` / `ConsultInspectionsListPage` (PDF)
- `ProcedimientosFilesList` (procedimientos de unidad)
- Tests: `files.controller.test.js`, `files.router.auth.test.js`,
  `fileValidation.test.js`, `files.router.express5.test.js`,
  `securityHeaders.test.js`
