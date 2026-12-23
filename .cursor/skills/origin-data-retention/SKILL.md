---
name: origin-data-retention
description: Persistencia de datos de origen en SICEN (AIS crudo NMEA/AISStream, respuestas Skylight/GFW, corridas SAR/HC, TTL configurable, fijación a causa, huecos de señal). Usar al tocar aisBridge, receptor NMEA, proxies Skylight/GFW, simuladores, o al consultar evidencias de origen para un MMSI.
---

# Datos de origen (UNODC fig. 2 / pp. 48-49, 76)

La prueba se apoya en el dato crudo, no solo en lo dibujado en el mapa.
Doc de producto: `docs/dominio-maritimo-y-evidencia-digital.md`
(MDA Cat. 1 vs Cat. 2; TTL y fijación a caso).

## Piezas

| Pieza | Path |
|---|---|
| Writer buffer | `services/originDataWriter.service.js` |
| Consulta / pin | `services/originData.service.js` |
| Modelos | `aisRawMessages`, `aisSignalGaps`, `providerResponses`, `simulationRuns` |
| API admin | `/api/originData/ais`, `/pin`, `/unpin`, `/simulations/:jobId` |
| UI | `/evidencia-digital/datos-origen` (`OriginDataPage.jsx`; menú Áreas de Gestión → Evidencia digital). La consulta devuelve `vessel` (base de buques + identidad AIS del rango) y la ficha va arriba de las tablas. |
| Hash | `utils/originHash.js` (`node:crypto`) |

## Retención (defaults)

| Colección | Env | Default | Por qué |
|---|---|---|---|
| AIS crudo + gaps | `AIS_RAW_TTL_DAYS` | **7** | Alto volumen; una semana alcanza para trazar un evento reciente en Atlas chico. |
| Providers | `PROVIDER_RESPONSE_TTL_DAYS` | **30** | Menos frecuente; útil para rehacer capas del mapa. |
| Simulaciones | `SIMULATION_RUN_TTL_DAYS` | **90** | Pocas corridas; conviene guardar el resultado más tiempo. |

TTL Mongo con `expireAt` + índice parcial `pinned: false`. Fijar (`POST /pin`) pone `pinned: true` y saca `expireAt`; queda en la cadena de custodia (`originPin` / `pin`). Unpin recalcula `expireAt` desde la fecha original del registro (`receivedAt` / `gapEndedAt` / `completedAt`), así un registro viejo puede expirar pronto.

Si el índice `expireAt_1` existe como índice plano (sin `expireAfterSeconds` ni filtro parcial), Mongo no borra nada. Repararlo con el script de mantenimiento (nunca en el arranque del server):

```bash
cd SICEN-back
npm run repair:origin-ttl-indexes
ORIGIN_TTL_BACKUP_FILE=/ruta/al/archive-o-directorio ORIGIN_TTL_INDEX_APPLY=true npm run repair:origin-ttl-indexes
```

El dry-run es el default y conecta con `autoIndex`/`autoCreate` en false (no crea colecciones ni índices). Apply exige `ORIGIN_TTL_BACKUP_FILE`: archive `mongodump --archive` no vacío, o directorio con `.bson` de las cuatro colecciones (una colección vacía deja `.bson` de 0 bytes + `.metadata.json`; eso cuenta como backup válido). El script no elimina documentos: lo hace el monitor TTL de Mongo. Procedimiento completo en `docs/dominio-maritimo-y-evidencia-digital.md`.

## Reglas

1. Encolar con `enqueueAisRawMessage` / `enqueueProviderResponse` / `enqueueSimulationRun` **sin await** en el hot path.
2. Si Mongo falla, el bridge/proxy/sim sigue: el writer solo loguea.
3. Nunca guardar API keys/tokens en `params`.
4. Fuentes AIS: `nmea-udp`, `aisstream` (y tags `skylight`/`gfw` si se persiste posición de esos orígenes como mensaje).
5. Hueco de señal: `AIS_SIGNAL_GAP_MINUTES` (default 15) entre reportes del mismo MMSI.
6. Batch: `ORIGIN_BATCH_SIZE` (50) / `ORIGIN_FLUSH_MS` (2000). Off: `ORIGIN_DATA_ENABLED=false`.

## Antipatrones

- `await` al writer dentro de `handleUpstreamMessage` o el UDP NMEA.
- Borrar crudos al podar el Map de 30 min del bridge (son capas distintas).
- Exponer la consulta sin `adminGuarded`.
- Poner `index: true` en `expireAt` además de `schema.index({ expireAt: 1 }, { expireAfterSeconds: 0, … })`. Mongoose descarta el duplicado y el TTL no se aplica.

## Ejemplos vivos

- `aisBridge.service.js` → AISStream JSON crudo
- `aisNmeaReceiver.service.js` → línea NMEA
- `skylightProxy.service.js` / `gfwProxy.service.js` → cuerpo crudo
- `hcSim.service.js` / `sarSim.service.js` → corrida + custody `simulationRun`
