# SICEN-back

API **Express 5 (ESM)** + MongoDB (Mongoose 9) del monorepo SICEN. Sirve `/api/*` y, si existe el build, la SPA desde `public/`.

La documentación general del producto, Docker, variables y módulos está en el **[README raíz](../README.md)**.

## Evidencia digital (UNODC Annex D, 2026)

El back implementa la serie de integridad / custodia / origen / S3 / paquete exportable:

| Pieza | Entrada típica |
|-------|----------------|
| SHA-256 + anulación | `src/utils/evidenceHash.js`, `src/utils/voidRecord.js` |
| Cadena de custodia | `src/utils/custodyAudit.js`, `GET /api/custody/*` |
| Datos de origen | `src/services/originData*.js`, `GET/POST /api/originData/*` |
| Storage local \| S3 | `src/services/storage/`, `STORAGE_DRIVER` |
| Paquete ZIP Ed25519 | `src/services/evidencePackage.service.js`, `/api/evidence-packages` |

Guía operativa y mapeo al manual:

**[`docs/dominio-maritimo-y-evidencia-digital.md`](../docs/dominio-maritimo-y-evidencia-digital.md)**

Skills: `evidence-integrity-pattern`, `custody-chain-pattern`, `origin-data-retention`, `evidence-s3-storage`, `evidence-package-pattern`.

## Arranque rápido

```bash
cp .env.example .env.development
# Completar JWT_SECRET, MONGO_*, etc. (valores de ejemplo: changeme)
npm install
npm run dev
```

Scripts útiles:

```bash
npm test
npm run verify:custody
npm run verify:evidence-package -- /ruta/paquete.zip
npm run backfill:evidence          # dry-run
npm run migrate:storage-s3         # dry-run local→S3
```

Plantilla de variables: [`.env.example`](./.env.example) (incluye origen, S3 y firma del paquete; **sin secretos reales**).
