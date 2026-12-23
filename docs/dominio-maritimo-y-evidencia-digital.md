# Dominio marítimo y evidencia digital en SICEN

Documento de referencia del monorepo SICEN (El Centinela, Prefectura Nacional Naval) sobre cómo la plataforma sostiene **conocimiento del dominio marítimo (MDA)** y **evidencia digital** alineada al manual de la UNODC.

## Fuente citada

- **Título:** *Maritime Domain Awareness and Digital Evidence: Navigating Admissibility in Court and Human Rights Implications*
- **Organismo:** United Nations Office on Drugs and Crime (UNODC), Global Maritime Crime Programme (GMCP) / Border Management Branch
- **Anexo:** Annex D (Manual)
- **Año:** 2026
- **PDF oficial:** [AnnexD_MANUAL_MARITIME_DOMAIN_AWARENESS_AND_DIGITAL_EVIDENCE.pdf](https://www.unodc.org/documents/Maritime_crime/AnnexD_MANUAL_MARITIME_DOMAIN_AWARENESS_AND_DIGITAL_EVIDENCE.pdf) (dominio `unodc.org`, verificado)
- **Índice de anexos:** [Publications & Resources — Maritime Crime](https://www.unodc.org/unodc/en/piracy/resources_Template.html)

Las citas de página de este documento se refieren a la numeración impresa del PDF oficial.

---

## 1. Qué es el MDA y cómo lo cubre SICEN

El **Maritime Domain Awareness (MDA)** es el conocimiento situacional del dominio marítimo: saber qué ocurre en el mar (quién navega, dónde, con qué patrón de conducta) a partir de sensores, fusiones de datos y análisis. El manual UNODC trata ese conocimiento no solo como herramienta operativa, sino también como posible **evidencia digital** en causas y sumarios.

### Categoría 1 — «saber a distancia» (*remote awareness*, p. 41)

El manual define la **Categoría 1** como datos generados por medios electrónicos remotos (AIS, VMS, radar costero, sensores satelitales, etc.) usados **solo** para detectar o monitorear actividad sospechosa y, si corresponde, disparar acciones de seguimiento (p. ej. despachar un medio). En esta categoría el material **no** se ofrece en un proceso adjudicativo para probar un hecho o un elemento de la infracción; es *cueing* / dato operativo, no prueba.

En SICEN, El Centinela (`/centinela`) cubre ese rol operativo:

| Capacidad | Rol MDA (Cat. 1) | Dónde vive |
|-----------|------------------|-----------|
| AIS en vivo (AISStream) + receptor NMEA propio | Posición / identidad de buques | `SICEN-back` bridge AIS, `SICEN-ais-receiver` |
| Skylight / GFW / FIU IUU | Detecciones y eventos IUU | Proxies `/api/skylight`, `/api/gfw`, `/api/fiuIuu` |
| Límites marítimos, batimetría, viento/corrientes/olas | Contexto espacial y ambiental | Capas del mapa + proxies |
| Patrullas de frontera | Planificación operativa (no es evidencia de causa) | Módulo EMPRE / unidades |
| Posicionamiento SICEN (GPS deportivo) | Seguimiento operativo de despachos | `docs/seguimiento-gps-movimientos-deportivos.md` |

### Categoría 2 — «probar a distancia» (*remote proof*, p. 42)

La **Categoría 2** usa el **mismo tipo** de datos remotos que la Categoría 1, pero con la intención de presentarlos en un procedimiento para **probar** ubicación, conducta sospechosa (p. ej. patrones compatibles con pesca IUU), rendezvous, duración, etc. El manual enfatiza que, al pasar de detección a prueba, la admisibilidad exige fiabilidad técnica **y** legalidad de la recolección (también análisis de derechos humanos en la Parte IV del manual).

SICEN habilita el pasaje Cat. 1 → Cat. 2 cuando un admin:

1. **Persiste datos de origen** (AIS crudo, respuestas de proveedores, corridas de simulación) con hash.
2. **Fija** esos datos a un caso (pin) para que el TTL no los borre.
3. Conserva **integridad** y **cadena de custodia** de archivos y accesos.
4. Genera un **paquete ZIP firmado** presentable en sumario o causa.

Las simulaciones HC/SAR (`SICEN-sim`) son **estimaciones / modelos**, no observación directa. En un testimonio técnico hay que declararlas como tales (ver § 5).

---

## 2. Requisitos de evidencia digital y cómo los cubre SICEN

El manual resume la autenticidad en tres pilares interrelacionados: **integridad**, **confiabilidad** y **atribución** (pp. 51–55). La cadena de custodia y los hash aparecen en pp. 51–52; el testimonio pericial / técnico, en pp. 53 y 64.

### Integridad y cadena de custodia (pp. 51–52)

El manual exige demostrar que el material es lo que dice ser y que no fue alterado; para evidencia digital recomienda medios técnicos (p. ej. valores hash) y un registro de quién tuvo el control.

### Qué es SHA-256

**SHA-256 (Secure Hash Algorithm 256-bit)** es un algoritmo criptográfico que transforma cualquier conjunto de datos en una cadena de texto de longitud fija de **256 bits (64 caracteres hexadecimales)**.

Su función principal es generar una huella digital única de la información para verificar su integridad. En SICEN esa huella se calcula sobre cada prueba, cada dato de origen y el paquete que se exporta.

#### Cómo funciona

Por ejemplo, si introducís el texto:

**Texto original**

Hola mundo

**Resultado SHA-256** (codificación UTF-8, 64 caracteres hexadecimales)

`ca8f60b2cc7f05837d98b208b57fb6481553fc5f1219d59618fd025002a66f5c`

El resultado completo depende exactamente del texto y de su codificación. El mismo texto en otra codificación produce otra huella.

Sus características principales:

1. **Longitud fija:** siempre genera 256 bits, independientemente del tamaño del archivo original.
2. **Unidireccional:** no podés recuperar el contenido original a partir del hash.
3. **Determinístico:** el mismo contenido siempre genera el mismo hash.
4. **Alta sensibilidad:** modificar un solo carácter produce un resultado completamente diferente.
5. **Resistencia a colisiones:** es extremadamente difícil encontrar dos contenidos diferentes que produzcan el mismo hash.

#### Para qué se utiliza

- **Seguridad:** almacenamiento y verificación de contraseñas (aunque para contraseñas se recomienda Argon2id, bcrypt o scrypt).
- **Archivos:** comprobar que un archivo no fue modificado.
- **Firmas digitales:** verificar la autenticidad e integridad de documentos.
- **Blockchain:** vincular bloques y verificar transacciones.
- **Software:** comprobar que un instalador descargado es legítimo e íntegro.

#### Ejemplo práctico

En Linux podés calcular el SHA-256 de cualquier archivo:

```bash
sha256sum archivo.pdf
```

Obtendrás una huella digital que podés comparar con la publicada por el emisor.

**Una distinción importante:** SHA-256 no cifra información. El cifrado permite recuperar el contenido mediante una clave; SHA-256 solamente genera una huella digital que no permite reconstruir el original.

SICEN:

- Calcula **SHA-256** de cada archivo de evidencia al subir (`evidenceHash.js`).
- **No borra** multas ni inspecciones: las **anula** con motivo, autor y fecha UTC (`voidRecord.js`).
- Versiona reemplazos de pruebas/PDF como `*.prev-...` (`fine_proves_previous` / `inspectionPDFPrevious`).
- Mantiene un **audit log append-only** encadenado (`prevEntryHash` → `entryHash`) en `custodyAuditLogs`.
- Firma el paquete exportable con **Ed25519** sobre `SHA256SUMS`.

### Confiabilidad y testimonio pericial (pp. 53 y 64)

La confiabilidad implica que la teoría e instrumento subyacentes son válidos y que se usaron correctamente. Para evidencia remota de Categoría 2, el manual (p. 64) describe un marco de apoyo testimonial: (1) el **operador** del sistema (qué se vio, cuándo, cómo se capturó) y (2) un **experto** sobre el sistema (hardware/software) para autenticidad y fiabilidad.

SICEN aporta artefactos para ese relato técnico (`report.html` del paquete, hashes, cadena de custodia, datos de origen crudos, versión/commit del simulador en corridas), pero **no sustituye** al testigo ni valida por sí solo la ciencia subyacente de un proveedor externo (Skylight, GFW, etc.).

### Atribución (p. 55)

Hay que vincular la evidencia a la parte o al hecho relevante (p. ej. que un MMSI / OMI corresponde al buque del caso). SICEN guarda MMSI, fuente, hashes y metadatos de actor (email/rol) en custodia y en datos de origen; la atribución jurídica final (¿era ese buque? ¿quién operaba?) sigue siendo del sumario / pericia, no del software.

---

## 3. Tabla de mapeo: manual → SICEN → limitaciones

| Requisito del manual (Annex D, 2026) | Implementación en SICEN | Archivos / endpoints | PR | Limitaciones / pendiente |
|--------------------------------------|-------------------------|----------------------|----|---------------------------|
| Integridad de archivos digitales (hash) (pp. 51–52) | SHA-256 al upload; verificación contra disco/S3 | `SICEN-back/src/utils/evidenceHash.js`; campos `fine_proves_evidence[]`, `inspectionPDFEvidence` | [#26](https://github.com/clissic/SICEN/pull/26) | Registros *backfill* llevan `origin: "backfill"` y `uploadedBy` vacío (no se reconstruye la subida original). |
| No destruir evidencia / conservación | Anulación con `voidedAt` / `voidedBy` / `voidReason`; listados excluyen anuladas | `utils/voidRecord.js`; `POST .../void/...`; UI `/anular` | [#26](https://github.com/clissic/SICEN/pull/26) | Patrullas y usuarios **no** son evidencia: siguen con flujos de borrado/gestión propios. |
| Cadena de custodia (pp. 51–52) | Log append-only encadenado; sin update/delete | `utils/custodyAudit.js`; `GET /api/custody/entity/:type/:id`; `GET /api/custody/verify`; UI `/evidencia-digital/custodia` | [#27](https://github.com/clissic/SICEN/pull/27) | Solo **admin** / **superAdmin** leen el historial. |
| Versionado ante edición | Archivo previo archivado como `.prev-...` | `utils/fineProveVersioning.js`; `archiveStoredInspectionPdf` | [#27](https://github.com/clissic/SICEN/pull/27) | Avatares y otros no-evidencia pueden seguir el flujo de borrado de archivo. |
| Datos de origen / crudos (fig. 2; contexto pp. 48–49, 76 en la serie del manual) | AIS NMEA/AISStream, providers, sims con hash + TTL + pin | `originDataWriter.service.js`; `/api/originData/*`; UI `/evidencia-digital/datos-origen`; repair `npm run repair:origin-ttl-indexes` | [#28](https://github.com/clissic/SICEN/pull/28) | TTL borra lo **no fijado** (defaults 7/30/90 días) solo si el índice TTL está bien (§ 5.1.2). Paquetes: solo origen fijado. Si Mongo falla al escribir, el bridge/proxy sigue (dato operativo sin persistir). |
| Almacenamiento seguro | Driver `local` o S3/compatible privado, SSE, URL firmada | `STORAGE_DRIVER`; `services/storage/*`; `docker-compose.s3-example.yml` | [#29](https://github.com/clissic/SICEN/pull/29) | Default local. Versioning/Object Lock del bucket son ops de deploy, no código. |
| Paquete presentable + firma digital (pp. 51–52) | ZIP: manifest, informe, custodia, origen fijado, `SHA256SUMS`, Ed25519 | `/api/evidence-packages`; `npm run verify:evidence-package`; UI en Custodia | [#30](https://github.com/clissic/SICEN/pull/30) | **ML-DSA (FIPS 204) pendiente** hasta soporte mantenido en Node. Sin clave PEM configurada no se genera el paquete. |
| Confiabilidad / testimonio (pp. 53, 64) | `report.html` con metodología; hashes; inputs/versión de sims | `evidencePackageReport.js`; `simulationRuns` | [#28](https://github.com/clissic/SICEN/pull/28), [#30](https://github.com/clissic/SICEN/pull/30) | SICEN no emite dictamen pericial. Sims HC/SAR son **estimadas**, no observadas. Proveedores externos: confiabilidad del sistema tercero queda fuera del repo. |
| Atribución (p. 55) | MMSI/OMI, actor de custodia, pin a caso | Modelos de origen + custodia + `case/case.json` del ZIP | [#27](https://github.com/clissic/SICEN/pull/27)–[#30](https://github.com/clissic/SICEN/pull/30) | No demuestra por sí solo identidad jurídica del operador del buque. |
| Cat. 1 vs Cat. 2 (pp. 41–42) | Mapa operativo + fijación/exportación a causa | El Centinela + pin + paquete | Serie #26–#30 | Sin pin/export, el dato AIS sigue siendo operativo (Cat. 1) y puede expirar por TTL. |

Skills de implementación: `evidence-integrity-pattern`, `custody-chain-pattern`, `origin-data-retention`, `evidence-s3-storage`, `evidence-package-pattern`.

---

## 4. Casos argentinos Bao Feng y Xinrun 579 (pp. 58–59)

El manual incluye, como ejemplos de Categoría 2 en sede administrativa, la práctica argentina de vigilancia remota:

- **Bao Feng** (p. 58): buque pesquero de bandera de Vanuatu detectado en enero de 2026 por el Sistema Guardacostas, con indicios de actividad de pesca en la ZEE argentina; el procedimiento se apoyó en evidencia electrónica integrada y análisis de conducta; tras notificación y ejercicio del derecho de defensa, se admitió la infracción y la autoridad pesquera nacional impuso y cobró una multa (el manual cita el monto en ARS y un equivalente aproximado en USD).
- **Xinrun 579** (p. 59): el manual lo presenta como precedente de 2025 en la consolidación de esa práctica: alertas AIS compatibles con arrastre y confirmación de presencia con **imágenes de radar de apertura sintética (SAR)**; esos elementos sustentaron el procedimiento disciplinario y una multa administrativa.

La lección del manual (p. 59) es que la evidencia remota de Categoría 2 puede ser **prueba operativa** suficiente para sancionar **sin control físico** del buque, y además puede alimentar la cooperación con Estado de bandera o de puerto. SICEN no reproduce esos expedientes: ofrece un stack técnico (integridad, custodia, origen, exportación firmada) para que Prefectura pueda sostener un relato similar en sumarios locales cuando corresponda.

---

## 5. Guía operativa: sumario o causa

Flujo pensado para **admin** / **superAdmin** (las APIs de custodia, origen y paquetes usan `adminGuarded`).

### 5.1 Fijar datos a un caso

1. Identificar el MMSI (y, si hay, OMI) del buque del hecho en El Centinela.
2. Abrir **Evidencia digital → Datos de origen** (`/evidencia-digital/datos-origen`) o usar la API:
   - `GET /api/originData/ais?mmsi=…&from=…&to=…`
3. Verificar hashes de mensajes / huecos de señal (`ais_signal_gaps`).
4. **Fijar** lo relevante al caso:
   - `POST /api/originData/pin` (quita `expireAt`, marca `pinned: true`; queda en custodia como `pin` / `originPin`).
5. Confirmar que la multa o inspección del caso ya tiene sus archivos con SHA-256 (si son pruebas de multa o PDF de inspección).

Sin pin, el TTL puede borrar crudos (ver § 5.1.1). Los paquetes de evidencia **solo incluyen registros de origen fijados** (`pinned: true`) vinculados al MMSI del caso.

### 5.1.1 Retención TTL, pin y unpin

Colecciones: `aisrawmessages`, `aissignalgaps`, `providerresponses`, `simulationruns`. Los documentos se escriben con `pinned: false` y un `expireAt` calculado desde la fecha del registro.

| Colección | Variable de entorno | Default |
|-----------|---------------------|---------|
| AIS crudo + huecos de señal | `AIS_RAW_TTL_DAYS` | 7 |
| Respuestas de proveedores (Skylight/GFW) | `PROVIDER_RESPONSE_TTL_DAYS` | 30 |
| Corridas de simulación (HC/SAR) | `SIMULATION_RUN_TTL_DAYS` | 90 |

Comportamiento:

- **Pin** (`POST /api/originData/pin`): `pinned: true` y se elimina `expireAt`. El monitor TTL de Mongo **no** borra fijados (el índice TTL usa `partialFilterExpression: { pinned: false }`).
- **Unpin** (`POST /api/originData/unpin`): `pinned: false` y se **recalcula** `expireAt` desde la fecha original del registro (`receivedAt` / fin del hueco / `completedAt`) más el TTL de la colección. Un registro antiguo que se desafija puede quedar ya vencido y expirar poco después.
- El borrado lo hace únicamente el **monitor TTL de MongoDB**, no la API ni scripts de mantenimiento.

### 5.1.2 Problema del índice plano `expireAt_1` y reparación

Los schemas definen un índice TTL sobre `{ expireAt: 1 }` con `expireAfterSeconds: 0` y `partialFilterExpression: { pinned: false }`. Si en Atlas (u otra instancia) ya existía un índice llamado `expireAt_1` **sin** esas opciones (índice plano), Mongoose **no** lo reemplaza solo: Mongo nunca borra documentos expirados y la base puede llenar la cuota.

Procedimiento operativo (solo las cuatro colecciones de origen; no corre al arrancar el server). El dry-run conecta con `autoIndex` y `autoCreate` desactivados: no crea colecciones ni construye el índice TTL.

1. **Backup verificado** de `aisrawmessages`, `aissignalgaps`, `providerresponses` y `simulationruns`. Elegí **una** forma; comprobá el backup **antes** del apply. Conservar el backup. `ORIGIN_TTL_BACKUP_FILE` acepta archive o directorio.

**Opción A — directorio** (recomendado para volcar solo las cuatro colecciones; `mongodump` acepta una `--collection` por corrida y escribe bajo `--out/<db>/`):

```bash
OUT=/ruta/origin-ttl-dump
mkdir -p "$OUT"
for c in aisrawmessages aissignalgaps providerresponses simulationruns; do
  mongodump --uri="$MONGO_URI" --db=SIGMU_DB --collection="$c" --out="$OUT"
done
ls -la "$OUT/SIGMU_DB"/aisrawmessages.bson \
  "$OUT/SIGMU_DB"/aissignalgaps.bson \
  "$OUT/SIGMU_DB"/providerresponses.bson \
  "$OUT/SIGMU_DB"/simulationruns.bson \
  "$OUT/SIGMU_DB"/*.metadata.json
```

Una colección **vacía** (p. ej. `simulationruns` en la demo) aparece como `simulationruns.bson` de **0 bytes** más `simulationruns.metadata.json`. Eso es un dump válido: el script lo acepta. Falta el `.bson` o un `.bson` de 0 bytes **sin** su `.metadata.json` → se rechaza.

**Opción B — archive** (archivo único no vacío vía `mongodump --archive`). Un archive suele ser de toda la DB (o de una sola colección por archivo); el script solo comprueba que el path exista, sea archivo y no esté vacío:

```bash
ARCHIVE=/ruta/SIGMU_DB.archive
mongodump --uri="$MONGO_URI" --db=SIGMU_DB --archive="$ARCHIVE"
ls -la "$ARCHIVE"
```

2. **Dry-run** (no modifica la base; imprime definición del índice `expireAt` y conteos: total, `pinned: true`, expirados no fijados, sin `expireAt`):

```bash
cd SICEN-back
npm run repair:origin-ttl-indexes
```

3. **Apply** solo con `ORIGIN_TTL_BACKUP_FILE` apuntando al backup **ya verificado** (archive no vacío **o** directorio con los cuatro `.bson` presentes; colección vacía = `.bson` 0 bytes + `.metadata.json`). Sin eso el script se niega a aplicar:

```bash
cd SICEN-back
# directorio:
ORIGIN_TTL_BACKUP_FILE=/ruta/origin-ttl-dump \
ORIGIN_TTL_INDEX_APPLY=true \
npm run repair:origin-ttl-indexes

# o archive:
ORIGIN_TTL_BACKUP_FILE=/ruta/origin-ttl.archive \
ORIGIN_TTL_INDEX_APPLY=true \
npm run repair:origin-ttl-indexes
```

4. **Verificar** en la salida (o con `listIndexes`) que `expireAt_1` tiene `expireAfterSeconds: 0` y `partialFilterExpression: { pinned: false }`. Comparar conteos con el dry-run. Guardar el backup.
5. El script **no elimina documentos**. Tras el repair, el monitor TTL de Mongo borrará los ya vencidos y no fijados. El dueño del sistema aprobó dejar que esos registros expirados no fijados se borren, porque quedan en el backup.

Script: `SICEN-back/scripts/repairOriginDataTtlIndexes.js` (`npm run repair:origin-ttl-indexes`). Skill: `origin-data-retention`.

### 5.2 Generar el paquete

1. Ir a **Evidencia digital → Custodia** (`/evidencia-digital/custodia`).
2. Consultar el caso (`carFine` / `shipFine` / `personalFine` / `vesselInspection`).
3. **Generar paquete de evidencia** (`EvidencePackageActions` → `POST /api/evidence-packages/:entityType/:entityId`).
4. Descargar el ZIP (`GET /api/evidence-packages/:packageId/download`). Requiere `EVIDENCE_PACKAGE_PRIVATE_KEY` (PEM Ed25519) configurada.

Contenido típico del ZIP:

```
manifest.json
report.html
SHA256SUMS
SIGNATURE.json
publickey.pem
case/case.json
custody/chain.json
origin/*.json
evidence/*
```

### 5.3 Verificar a mano

1. Descomprimir sin alterar archivos.
2. Recalcular SHA-256 de cada ruta listada en `SHA256SUMS` y comparar.
3. Verificar la firma Ed25519 de `SHA256SUMS` con `publickey.pem` (o `GET /api/evidence-packages/public-key`).
4. Comprobar que cada `entryHash` de `custody/chain.json` coincide con el payload canónico.
5. Atajos: botón **Verificar ZIP** en Custodia, o  
   `cd SICEN-back && npm run verify:evidence-package -- /ruta/paquete.zip`  
   Un byte alterado debe fallar.

### 5.4 Qué explicar en un testimonio técnico

Alineado a pp. 53 y 64 del manual, conviene distinguir:

| Rol | Qué puede aportar SICEN / el operador |
|-----|----------------------------------------|
| Operador del sistema | Qué buque/MMSI se observó, ventana temporal, capas usadas, que se fijaron crudos al caso, que se generó el paquete y se verificaron hashes. |
| Experto técnico | Cómo se calcula SHA-256, cómo se encadena la custodia, qué firma Ed25519 protege el ZIP, qué driver de almacenamiento se usó, qué versión/commit del simulador produjo una corrida. |
| Límites honestos | Lo **simulado** (HC/SAR) no es observación; lo **estimado** por un modelo no equivale a un sensor in situ; datos no fijados pudieron expirar; ML-DSA aún no está; la admisibilidad jurídica la decide el órgano competente. |

No afirmar que SICEN «garantiza admisibilidad judicial»: el software documenta integridad y trazabilidad; el derecho aplicable y el tribunal evalúan el resto.

---

## 6. Variables de entorno relevantes

Ver `.env.example` (raíz) y `SICEN-back/.env.example`. Resumen:

| Grupo | Variables | Notas |
|-------|-----------|-------|
| Origen | `ORIGIN_DATA_ENABLED`, `AIS_RAW_TTL_DAYS`, `PROVIDER_RESPONSE_TTL_DAYS`, `SIMULATION_RUN_TTL_DAYS`, `AIS_SIGNAL_GAP_MINUTES` | Defaults pensados para Atlas chico. Retención, pin/unpin e índices TTL: § 5.1.1–5.1.2. Repair: `ORIGIN_TTL_BACKUP_FILE` (archive o directorio mongodump verificado) + `ORIGIN_TTL_INDEX_APPLY=true` (nunca en startup). |
| Storage | `STORAGE_DRIVER`, `S3_*` | Default `local`. Ejemplo MinIO: `docker-compose.s3-example.yml` (credenciales falsas). |
| Paquete | `EVIDENCE_PACKAGE_PRIVATE_KEY`, `EVIDENCE_PACKAGE_PUBLIC_KEY`, `EVIDENCE_PACKAGE_SIGNING_ALG=ed25519`, `EVIDENCE_PACKAGE_KEY_VERSION` | Nunca commitear PEM reales. |

---

## 7. Lecturas relacionadas en el repo

- README raíz — resumen y link a este documento.
- Skills: `evidence-integrity-pattern`, `custody-chain-pattern`, `origin-data-retention`, `evidence-s3-storage`, `evidence-package-pattern`.
- `docs/seguimiento-gps-movimientos-deportivos.md` — GPS de movimientos deportivos (capa operativa distinta del paquete de causa).
- `SICEN-ais-receiver/README.md` — hardware NMEA que alimenta AIS crudo.
- `SICEN-sim/README.md` — worker HC/SAR cuyas corridas pueden quedar en `simulationRuns`.
