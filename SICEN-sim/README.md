# SICEN-sim — worker de simulación HC y SAR

Servicio Python (FastAPI) que calcula:

- **HC:** trayectorias y meteorización de derrames de hidrocarburo.
- **SAR:** deriva Leeway de objetos (PIW, balsas, embarcaciones) y fase ADD
  hundido → reaparición.

Usado por **El Centinela** a través de la API Node (`/api/hc`, `/api/sar`).

Cada corrida que el back registra puede persistirse como **dato de origen**
(`simulationRuns`: inputs, versión/motor, resultado + hash) y fijarse a un caso
para el paquete de evidencia. Las trayectorias son **simuladas / estimadas**,
no observación directa — ver
[`docs/dominio-maritimo-y-evidencia-digital.md`](../docs/dominio-maritimo-y-evidencia-digital.md)
(manual UNODC *Maritime Domain Awareness and Digital Evidence*, Annex D, 2026).

## Arranque local (sin Docker)

```bash
cd SICEN-sim
python -m venv .venv
# Windows:
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8091
```

Health: `GET http://127.0.0.1:8091/health`

### HC

- Catálogo: `GET /oils`
- Simular: `POST /run`
- Spike: `python scripts/spike_openoil.py`

### SAR

- Catálogo: `GET /sar-objects`
- Simular: `POST /run-sar`
- Spike: `python scripts/spike_leeway.py`

Criterio spike SAR: job completa, timesteps ≥ 2, features > 0, `meta.engine` informado.

## Docker

```bash
docker build -t sicen-sim .
docker run --rm -p 8091:8091 -e SICEN_SIM_ENGINE=auto sicen-sim
```

En la imagen se instala OpenDrift + **`adios-db`** (`requirements-opendrift.txt`).
**No** se usa `oil_library` ni `oil_library-oil`: esa librería de NOAA está
archivada y el paquete `oil_library-oil` **no existe en PyPI** (404), así que
rompía el `pip install`. OpenDrift ≥1.13 resuelve los aceites GENERIC con
`adios_db` (nombres en `app/oils.py`). Si OpenDrift no llega a instalarse, el
worker usa motores **Lagrangian** (HC NOAA-like / SAR leeway-like).

## Variables

| Variable | Default | Descripción |
|----------|---------|-------------|
| `SICEN_SIM_ENGINE` | `auto` | `auto` \| `lagrangian` \| `opendrift` |
| `SICEN_SIM_CACHE_DIR` | `data/cache` | Cache forzado Open-Meteo |
| `SICEN_SIM_CACHE_TTL_S` | `21600` | TTL cache (6 h) |
| `PORT` | `8091` | Puerto uvicorn |
| `MPLCONFIGDIR` | `/tmp/matplotlib` | Cache de Matplotlib (rootfs read-only) |
| `XDG_CONFIG_HOME` | `/tmp` | Config de usuario (OpenDrift/Matplotlib) |

Con `auto`: OpenOil / OpenDrift Leeway si están instalados; si no, Lagrangian.
Los casos SAR `piw_deceased_submerged` (ADD) usan siempre Lagrangian.

## Contrato `POST /run` (HC)

```json
{
  "lat": -35.05,
  "lon": -55.85,
  "volumeM3": 10,
  "oilTypeId": "diesel",
  "startTime": "2026-09-13T18:00:00Z",
  "horizonHours": 12,
  "releaseDurationHours": 0,
  "numParticles": 2000,
  "constantForcing": false
}
```

Respuesta: `timesteps[]`, `contours[]`, `budget`, `meta`.

## Contrato `POST /run-sar`

```json
{
  "lat": -35.05,
  "lon": -55.85,
  "objectTypeId": "piw_unknown",
  "startTime": "2026-09-13T18:00:00Z",
  "horizonHours": 12,
  "uncertaintyRadiusM": 500,
  "numParticles": 2000,
  "constantForcing": false
}
```

`horizonHours`: 6 | 12 | 24 | 48.

Respuesta: `timesteps[]` (GeoJSON + `phase` / `addMean` si aplica), `contours[]`, `meta`
(`floatState`, `engine`, LKP, objeto, ADD si hundido).

### ADD (persona fallecida hundida)

`objectTypeId: "piw_deceased_submerged"`: acumula °C·día con SST hasta ~100
(banda Monte Carlo 80–140); sin partículas en superficie hasta flotar; luego
leeway de fallecido flotando. Sin corriente 3D de fondo.

## SICEN-back

En `.env.development`:

```
HC_SIM_ENABLED=true
SAR_SIM_ENABLED=true
HC_SIM_URL=http://127.0.0.1:8091
```

`SAR_SIM_ENABLED` reutiliza la misma URL del worker (`HC_SIM_URL`).
