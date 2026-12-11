---
name: evidence-package-pattern
description: >-
  Paquete exportable de evidencia SICEN (ZIP con manifest, informe HTML,
  cadena de custodia, datos de origen fijados, SHA256SUMS y firma Ed25519;
  generación admin con rate limit, descarga autenticada/URL firmada,
  verificación). Usar al tocar exportación de causas/sumarios, firma de
  paquetes, /api/evidence-packages, o la UI de custodia «Generar paquete».
---

# Paquete de evidencia exportable (UNODC Anexo D)

Un usuario autorizado (admin / superAdmin) arma un ZIP presentable en causa o
sumario a partir de una multa o inspección, sin links públicos.

Doc de producto: `docs/dominio-maritimo-y-evidencia-digital.md` (manual UNODC
*Maritime Domain Awareness and Digital Evidence*, Annex D, 2026).

## Piezas

| Pieza | Path |
|---|---|
| Constantes | `SICEN-back/src/constants/evidencePackage.js` |
| Config Zod | `config/evidencePackageSigning.config.js` |
| Firma | `utils/evidencePackageSigning.js` (`node:crypto` Ed25519) |
| Informe | `utils/evidencePackageReport.js` (HTML en español) |
| Servicio | `services/evidencePackage.service.js` |
| Verificación | `utils/evidencePackageVerify.js` + `npm run verify:evidence-package` |
| API | `/api/evidence-packages` (`adminGuarded` + rate limit) |
| UI | `EvidencePackageActions` en `/evidencia-digital/custodia` |

## Formato del ZIP

```
manifest.json          # caso, UTC, autor, commit SICEN, archivos+SHA-256
report.html            # informe legible (metodología y verificación)
SHA256SUMS             # huellas de todo el contenido listado
SIGNATURE.json         # firma Ed25519 de SHA256SUMS (alg + keyVersion)
publickey.pem          # clave pública del paquete
case/case.json         # resumen del caso (solo datos del caso)
custody/chain.json     # entradas de custodia del caso + hashes
origin/*.json          # AIS/providers/sims fijados al MMSI del caso
evidence/*             # archivos originales (actuales y versiones previas)
```

## Reglas

1. ZIP con `archiver` (stream + compresión). Firma **Ed25519** vía
   `node:crypto`. **ML-DSA (FIPS 204) pendiente** hasta soporte mantenido.
2. `EVIDENCE_PACKAGE_PRIVATE_KEY` solo por env, validada con Zod (PEM
   PKCS#8 Ed25519). Alg y `EVIDENCE_PACKAGE_KEY_VERSION` por config.
3. Descarga: stream autenticado o URL firmada S3 (TTL 600–900 s). Nunca
   link público permanente.
4. Registrar custodia `export` sobre el caso y sobre `evidencePackage`.
5. Rate limit propio (`evidencePackageRateLimiter`).
6. No incluir datos personales ajenos al caso.
7. La verificación recalcula hashes, comprueba firma y hashes de custodia;
   un byte alterado debe fallar.

## Antipatrones

- ❌ Servir el ZIP desde `/uploads` público
- ❌ Meter la clave privada en el repo o en el PR
- ❌ Borrar evidencias al exportar
- ❌ Confiar en el MIME/nombre del cliente para el contenido del paquete

## Template API

```js
// Generar
POST /api/evidence-packages/:entityType/:entityId
// entityType: carFine | shipFine | personalFine | vesselInspection

// Descargar (auth)
GET /api/evidence-packages/:packageId/download

// Clave pública
GET /api/evidence-packages/public-key

// Verificar ZIP subido
POST /api/evidence-packages/verify  (multipart field: package)
```

```bash
cd SICEN-back && npm run verify:evidence-package -- /ruta/paquete.zip
```

## Ejemplos vivos

- `SICEN-back/src/services/evidencePackage.service.js`
- `SICEN-back/src/utils/evidencePackageVerify.test.js`
- `SICEN-front/src/components/EvidencePackageActions.jsx`
- `SICEN-front/src/pages/CustodyHistoryPage.jsx`
