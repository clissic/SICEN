# SICEN-front

SPA **React 19 + Vite 8 + React Router 7** del monorepo SICEN. Estilos Bootstrap 5.3 y tema claro/oscuro.

La documentación general del producto, rutas SPA y módulos está en el **[README raíz](../README.md)**. Paleta: [`PALETA_COLORES.md`](./PALETA_COLORES.md).

## Evidencia digital (UI)

Pantallas admin alineadas al plan UNODC (Annex D, 2026):

| Ruta | Uso |
|------|-----|
| `/evidencia-digital` | Menú: custodia, datos de origen y manual UNODC (Anexo D) |
| `/evidencia-digital/custodia` | Historial de custodia, verificación de cadena, **Generar / descargar / verificar** paquete ZIP (`EvidencePackageActions`) |
| `/evidencia-digital/datos-origen` | Consulta de AIS crudo, huecos de señal y fijación a caso |
| `/*/anular` (multas e inspecciones) | Anulación con motivo (`VoidReasonModal`) — no borrado |

Los archivos de evidencia se piden con JWT (`AuthenticatedImage` / `toAuthenticatedFileUrl`); no se usan URLs públicas `/uploads/...` en el navegador.

Guía completa: **[`docs/dominio-maritimo-y-evidencia-digital.md`](../docs/dominio-maritimo-y-evidencia-digital.md)**.

## Arranque rápido

```bash
cp .env.example .env.development   # opcional: VITE_CARTO_API_KEY, VITE_SENTRY_*
npm install
npm run dev                        # http://localhost:5173 (proxy /api → :3000)
npm test
npm run build                      # escribe en ../SICEN-back/public
```

El backend debe estar corriendo en el puerto configurado (por defecto 3000).
