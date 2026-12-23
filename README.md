# Sistema Centinela (SICEN)

Aplicación para la **Prefectura del Puerto de Montevideo**: API **Node.js 24 (Express 5, ESM)** con **MongoDB (Mongoose 9)** y autenticación **JWT**, más SPA **React 19 + Vite 8** y **React Router 7**. Estilos: **Bootstrap 5.3** (CDN) e iconos Bootstrap Icons; tema claro/oscuro con `data-bs-theme` y estilos en `SICEN-front/src/styles/sistema.css`, `SICEN-front/src/styles/menu-tiles.css` (tarjetas de menú e inicio) y `SICEN-front/src/styles/user-state-badges.css` (barras de especializaciones en el inicio).

## Estructura del monorepo

| Ruta | Rol |
|------|-----|
| **`SICEN-back/`** | Servidor Express. Sirve la API bajo **`/api/*`** y, si existe el build, la SPA desde **`SICEN-back/public/`**. |
| **`SICEN-front/`** | Código fuente React. **`npm run build`** genera estáticos en **`../SICEN-back/public`**. |
| **`SICEN-ais-receiver/`** | Receptor AIS autohospedado (Docker + AIS-catcher con dongle RTL-SDR). Envía NMEA vía UDP al backend. Ver `SICEN-ais-receiver/README.md` para instalación de hardware, configuración y despliegue. |
| **`SICEN-sim/`** | Worker Python (FastAPI) para simulaciones oceanográficas (derrame HC con OpenOil/Lagrangian, deriva SAR con Leeway/ADD). |
| **Raíz** | `package.json` con **Prettier** para formatear todo el repo (`npm run format`). Aquí se instala solo Prettier; no sustituye los `node_modules` de front ni back. |

Documentación de paleta y tokens CSS: **`SICEN-front/PALETA_COLORES.md`**.

### Dominio marítimo y evidencia digital (UNODC)

SICEN (en particular **El Centinela**) cubre el **conocimiento del dominio marítimo (MDA)** y, con la serie de PRs #26–#30, también la **evidencia digital** orientada a sumarios y causas: integridad SHA-256 y anulación, cadena de custodia encadenada, datos de origen (AIS/providers/sims) con TTL y fijado a caso, almacenamiento local o S3/compatible cifrado, y paquete ZIP firmado Ed25519 (ML-DSA pendiente).

Guía completa (MDA Cat. 1 «saber a distancia» vs Cat. 2 «probar a distancia», mapeo al manual, casos Bao Feng / Xinrun 579, guía operativa): **[`docs/dominio-maritimo-y-evidencia-digital.md`](docs/dominio-maritimo-y-evidencia-digital.md)**. Cita el manual UNODC *Maritime Domain Awareness and Digital Evidence* (Annex D, 2026).

### Alcance del producto

SICEN es una **plataforma operativa amplia** para la Prefectura: bases de datos (buques, gente de mar), gestión de unidades, usuarios, herramientas externas y, de forma **no central** en la experiencia diaria del usuario, **multas** (vehículos terrestres, buques y personas). El menú principal y la tarjeta de datos personales **no priorizan** el módulo de multas; las pantallas y API relacionadas con multas **siguen disponibles** y se irán **reforzando y alineando** en próximas entregas.

### Cambios recientes documentados en código

| Área | Detalle |
|------|---------|
| **Inicio (`/home`) — menú principal** | La columna derecha agrupa las opciones en **subsecciones** (mismo criterio visual que Sistemas externos: título en mayúsculas y borde inferior). Enlaces operativos vía **`MainMenuLink`**: si falta **`userTutorial`**, clic muestra SweetAlert en lugar de navegar. **Menú principal:** *El Centinela* → `/centinela` (`centinelaMenu.jpg`, mapa Leaflet + OpenSeaMap + capa AIS); *Estado Rector de Puertos* → `/estado-rector-puertos` (`erpMenu.jpg`, ícono `bi-globe`); *Mi Unidad* → `/mi-unidad` (cabecera `/img/<unit>.jpg` según `user.unit`, codificado en URL, con imagen de respaldo si falta el archivo; en el recuadro del tile se mantiene el **escudo** de la unidad como antes). **Áreas de Gestión:** gestión de buques, gente de mar, multas, unidades y usuarios (la última solo enlaza para **admin** / **superAdmin**). **Ayudas al navegante:** *Sistemas externos* → `/herramientas` (hub de mapas, meteorología y otras herramientas). Las rejillas de tarjetas usan `row-cols-1 row-cols-md-2 row-cols-lg-1 row-cols-xl-3`: entre **992px y 1199px** las fichas se muestran **una debajo de la otra**; desde **1200px**, tres columnas. |
| **Inicio (`/home`) — tarjeta de perfil** | Se quitó el bloque lateral «Mi Unidad» (pasó al menú principal). En la tarjeta de perfil siguen datos de usuario y unidad; el **rol** se muestra con etiqueta legible vía `userRoleLabel()` (p. ej. «Funcionario de PNN», no el valor crudo de BD). Se mantienen **sin** indicador «Multas realizadas» ni botón «MIS MULTAS» (la ruta `/mis-multas` puede seguir existiendo). Los botones **Cambiar contraseña**, **Actualizar datos** y **Manual usuario** → `/manual-usuario`: disposición en **fila de tres** con ícono arriba, texto centrado y línea inferior; en viewport **992px–1199px** la misma fila pasa a **una columna** (`row-cols-3 row-cols-lg-1 row-cols-xl-3`). Estilo del botón según tema: **`btn-light`** en modo claro y **`btn-dark`** en modo oscuro (`useBootstrapTheme()` en `HomePage.jsx`). **Actualizar datos** (`UpdateDataPage.jsx`): además de datos personales, permite solicitar **especializaciones** en líneas dinámicas (desplegable obligatorio por línea usada + certificado PDF/imagen opcional); el correo de `POST /api/users/updateDataForm` lista las especializaciones y adjunta los certificados. |
| **Inicio (`/home`) — especializaciones** | Debajo de los botones de perfil, bloque **«Especializaciones del usuario:»** (`UserStateBadges.jsx`): una barra por cada especialización **activa** (`states[].isActive === true`), solo con el **nombre** (sin sigla en pantalla) e ícono Bootstrap al estilo de las tarjetas del menú, en tonos neutros según tema (`user-state-badges.css`). Desde **1200px** el bloque se muestra siempre; por debajo, **acordeón** con el mismo título (clic para desplegar). Texto de barras: **1 rem** en viewport **≤ 991px**. Catálogo en `SICEN-front/src/constants/userStates.js` (alineado a `SICEN-back/src/constants/userStates.js`). |
| **Manual usuario y acceso al sistema** | Campo **`userTutorial`** en usuarios (`default: false`). Hasta completarlo, el usuario **no** puede usar las opciones del menú principal ni las áreas de gestión (ni por URL directa). **Front:** `MainMenuLink` muestra SweetAlert al hacer clic; `ProtectedRoute` redirige a **`/tutorial-requerido`** (mensaje + botones «Menú principal» y «Manual usuario»). **Back:** middleware **`checkUserTutorial`** en `SICEN-back/src/middlewares/auth.js`, encadenado **después** de `checkLogin` y middlewares de rol (`authChains.js`: `guarded`, `adminGuarded`, etc.). Exentos de exigir tutorial: sesiones, cambio/actualización de datos propios, **`POST /api/users/complete-user-tutorial`**, lectura de unidades para el inicio. Pantalla **`/manual-usuario`**: contenido placeholder y botón **Confirmar curso completado** → API → actualiza sesión. |
| **Modificar usuario (`/usuarios/editar`)** | Al buscar un usuario, formulario con checkboxes de las **ocho especializaciones** canónicas (merge con lista por `name`; usuarios antiguos sin `states` ven las ocho desmarcadas). El `PUT` persiste el array `states` (`{ name, isActive }`). Tras guardar, scroll al mensaje de éxito/error (`scrollElementIntoViewById`). |
| **Estado Rector de Puertos (`/estado-rector-puertos`)** | Hub con tres tarjetas (`EstadoRectorPuertosPage.jsx`): **CIALA** (enlace externo en pestaña nueva a `https://ciala.acuerdolatinoamericano.org/`; se eligió enlace directo porque el sitio rechaza embebido en iframe, indicador `bi-box-arrow-up-right` + popover «Se abre en otra pestaña»), **Inspecciones** → `/estado-rector-puertos/inspecciones` y **OSERP** → `/estado-rector-puertos/oserp`. Imágenes en `public/img/`: `CIALAmenu.jpg`, `inspectionsMenu.jpg`, `inspectorsMenu.jpg`. |
| **OSERP — hub (`/estado-rector-puertos/oserp`)** | Menú con tres tarjetas (`OserpMenuPage.jsx`, grilla `row-cols-lg-3`): **ALTAS / BAJAS** → `/estado-rector-puertos/oserp/alta` ("Dar de alta o de baja usuarios como OSERP.", sólo **admin**), **CÓDIGOS Y REGLAMENTOS** → `/estado-rector-puertos/oserp/codigos-reglamentos` ("Documentación útil para el OSERP.") y **ASISTENTE DE DEFICIENCIAS** → `/estado-rector-puertos/oserp/asistente-deficiencias` ("Asistente especializado para buscar las diferentes deficiencias según la necesidad del OSERP.", placeholder en desarrollo). Debajo de las tarjetas, **listado de OSERP habilitados** (`OserpActiveList`): trae `usersGetAll()`, filtra a los que tienen el estado OSERP activo y los muestra en tabla (Inspector, Unidad, Email, fecha de habilitación desde `states[].lastModify`) con **buscador por palabras clave** y **paginación de 5 por página**. |
| **OSERP — Altas / Bajas (`/oserp/alta`)** | `OserpAltaPage.jsx` (admin): dos columnas. **Alta** usa `OserpCandidateCombobox` (lista usuarios que **no** son OSERP activos); **Baja** reusa `InspectorCombobox` (OSERP activos). Cada acción confirma con SweetAlert, persiste el array `states` activando/desactivando sólo la habilitación OSERP (las demás quedan intactas) vía `PUT /api/users/updateUser/:id`, muestra cartel de éxito y remonta ambos comboboxes (`refreshKey`) para que el usuario movido salte de una lista a la otra. Si el usuario se modifica a sí mismo, refresca la sesión. |
| **OSERP — Códigos y reglamentos (`/oserp/codigos-reglamentos`)** | `OserpCodesPage.jsx` lista la documentación de `SICEN-front/public/files/OSERP` en **dos columnas** (una sola en mobile): **Convenios internacionales** (carpeta `Internacionales`) y **Reglamentación nacional** (carpeta `Nacionales`), cada una con **buscador por palabras clave** debajo del título, ícono por tipo, fecha (mtime) y tamaño, botón **Descargar** y paginación de **5 archivos por página** por columna (mismo estilo que el listado de procedimientos, pero **sin backend** y sólo lectura). Debajo del encabezado hay un enlace que abre el PDF **«Códigos de Deficiencia de PSC»** (archivo suelto en la raíz de `OSERP`) en **otra pestaña** (`target="_blank"`, ícono `bi-box-arrow-up-right`); se eligió enlace directo porque el navegador bloquea su previsualización embebida en iframe. El catálogo se genera en `src/generated/oserpFilesManifest.js` mediante `scripts/generate-oserp-manifest.mjs` (hook `prebuild` + plugin de Vite que lo regenera en cada build/watch y al cambiar archivos en dev): expone `{ internacionales, nacionales, root }`, cada ítem `{ name, url, kind, sizeBytes, modifiedAt }` con la **URL derivada del nombre real en disco** (clave para nombres con acentos guardados en forma NFD). Las URLs quedan como `/files/OSERP/...` (servidas por Vite en dev y por el backend desde `public/` en producción). Para sumar documentos, dejarlos en la carpeta y recompilar el front. |
| **Inspecciones — hub y estadísticas (`/estado-rector-puertos/inspecciones`)** | Menú con cuatro tarjetas (`InspectionsMenuPage.jsx`): **EJERCICIO ACTUAL** con `<select>` de años (`calendarERP.jpg`), **REGISTRO DE INGRESOS** → `/inspecciones/nueva` (`createInspection.jpg`, copy "Registro de ingreso de buque a puerto nacional previo a inspección."), **REGISTRO DE INSPECCIONES** → `/inspecciones/modificar` (`readInspection.jpg`, copy "Ingreso y modificación de inspecciones a buques ingresados") y **ELIMINAR** → `/inspecciones/eliminar` (`deleteInspection.jpg`, sólo **admin**, borde rojo). Debajo, **panel de estadísticas** acotado al ejercicio: card **"Inspecciones realizadas"** que cuenta solo Prioridad 1 + Prioridad 2 (excluye "Sin prioridad") + 3 contadores (P1, P2, % Deficientes P1); tabla **Detalle por prioridad CIALA** (`Sin prioridad` / `Prioridad 1` / `Prioridad 2` con ingresos / inspecciones / deficientes / % deficientes); **Resumen de deficiencias** (detectadas, promedio por inspección, con deficiencias, con deficiencias IGS); **Top puertos por cobertura P1** (`Ingresos P1 / Insp. P1 / % Cobertura`, top 5 ordenado por cobertura desc); **Top deficiencias por código**; **Inspecciones por inspector** (sólo OSERP activos con columnas `Insp. P1 / Insp. P2 / Total`, ranking atribuido **exclusivamente al array `inspectors`**, sin fallback a `metadata.createdBy`); gráfica **Top 5 inspectores P1** con `VesselShipTypeBarChart` (`react-chartjs-2`). El ejercicio activo persiste en `localStorage` (`sicen_inspection_active_year`) y se sincroniza entre páginas/pestañas vía evento custom — helper en `SICEN-front/src/utils/inspectionExercise.js`. |
| **Inspecciones — Convención "Ingreso" vs "Inspección"** | El módulo distingue dos clases de registros en la colección `vesselInspections`: con `inspectionPerformed: false` es un **Ingreso pendiente** (placeholder automático del alta de Ultramar o un arribo cargado a la espera de la diligencia) y con `inspectionPerformed: true` es una **Inspección realizada**. El alta se hace en **dos pasos** por decisión de UX: primero se registra el ingreso (sin datos de diligencia) y, cuando se realiza la inspección, se completa desde la tabla. Todos los listados filtran `inspectionPerformed` explícitamente. Detalle del flujo, contratos y reglas derivadas en el skill `inspection-active-year`. |
| **Inspecciones — Registro de ingresos (`/inspecciones/nueva`)** | Formulario simplificado (`CreateInspectionPage.jsx`) que solo captura `vesselId`, `arrivalDate`, `arrivalPort` y `cialaPriority`. El buque se elige con **`VesselUltramarCombobox`** (busca por OMI o nombre sobre `GET /api/vessels/by-type/Ultramar`, leyenda con link a Gestión de buques si el buque falta). **Prioridad CIALA** y **Puerto de ingreso** son `<select>` con opciones fijas (catálogos en `SICEN-front/src/constants/inspectionFormOptions.js`: `URUGUAY_ARRIVAL_PORTS` y `CIALA_PRIORITY_OPTIONS`). El payload siempre fuerza `inspectionPerformed: false`, `inspectionDate: null`, `deficiencies: []`. Si la fecha de arribo es **futura**, se muestra un SweetAlert de confirmación antes de enviar. Botón: **"Registrar ingreso"**. |
| **Inspecciones — Registro de inspecciones (`/inspecciones/modificar`)** | `ConsultInspectionsListPage.jsx` lista los registros del ejercicio en **tres secciones** independientes con búsqueda por OMI/nombre del buque y paginación (`PAGE_SIZE = 5`): **Mis inspecciones** (`mine: true, performed: true` — filtra contra el array `inspectors`, NO contra `createdBy`), **Ingresos sin inspección** (`performed: false`, header amarillo) y **Todas las inspecciones del sistema** (`performed: true`, columna extra **"Inspectores"** con badges `bi-person-badge` + popover). Las inspecciones realizadas exponen también la **fecha de inspección** y un ícono `bi-filetype-pdf` naranja para descargar el reporte (deshabilitado cuando no hay PDF, con nombre sugerido `Inspeccion-<OMI>-<NOMBRE>-<YYYYMMDD>.pdf`). Los botones **"Inspeccionar"** (en ingresos pendientes) y **"Modificar"** (en inspecciones realizadas) abren el mismo modal `InspectionCompletionModal`. Tras guardar, un `refetchNonce` compartido refresca las tres tablas. |
| **Inspecciones — Modal de completar/editar (`InspectionCompletionModal.jsx`)** | Modal Bootstrap manual con backdrop, cierre por `Escape` y bloqueo de scroll. **Funciona en dos modos** deducidos de `inspection.inspectionPerformed`: `create` (header amarillo, "Registrar inspección", botón "Registrar inspección") y `edit` (header azul, "Modificar inspección", botón "Guardar cambios", todos los campos precargados desde el documento). Campos: resumen read-only del buque (OMI/nombre, fecha de ingreso, puerto, prioridad), **fecha de inspección** con `min={arrivalDate}`, **PDF** (≤ 1 MB; en modo edición muestra el PDF actual con acciones Ver / Reemplazar / Quitar — al quitar sin subir uno nuevo, envía `removeInspectionPDF: true`), **identidad del inspector** (checkbox "La inspección la realizó el usuario" tildado por defecto; al destildar habilita `InspectorCombobox` para elegir otro OSERP activo) y lista dinámica de **deficiencias** (`code`, `name`, `rule`, `actionsTaken: number[]` separados por coma o espacio, `ISMrelated`). Envía `PUT /api/vesselInspections/:id` con `inspectors: [emailFinal]` explícito (sin auto-tagging), maneja z-index para que SweetAlert quede por encima del modal (`fireSwalAboveModal`) y cierra el modal antes del Swal de éxito para evitar deadlocks visuales. |
| **Inspecciones — Anular (`/inspecciones/anular`)** | `VoidInspectionPage.jsx` (admin), pantalla con dos filtros opcionales combinables: **OMI/nombre del buque** y **fecha exacta de inspección** (cualquiera de los dos, o ambos). No precarga nada hasta que el operador aprieta "Buscar" (no listar el sistema entero al entrar). Tabla con columnas **Buque (OMI — Nombre) · Fecha de inspección · Puerto · Inspectores (badges con popover) · Anular**. El botón **Anular** abre `VoidReasonModal` con resumen de buque, fecha, puerto e inspectores y exige un motivo. La inspección y su PDF se conservan; una casilla permite ver solo las anuladas, con motivo, autor y fecha. |
| **Inspecciones — Componentes compartidos** | **`InspectorCombobox`** (`SICEN-front/src/components/InspectorCombobox.jsx`): combobox buscable que trae `usersGetAll()` y filtra a OSERP activos (mismo criterio que `getInspectionStats`). Devuelve el email del usuario; soporta `disabled` y `disabledPlaceholder` para el caso "es el usuario actual". Reusa estilos `vessel-combobox*`. **`InspectorBadge` / `InspectorsCell` / `inspectorPlainLabel`** (`SICEN-front/src/components/InspectorBadge.jsx`): badges `bi-person-badge` con popover renderizado vía **`createPortal`** en `document.body` con `position: fixed` y `z-index: 1100`, para no quedar recortado por el `overflow` de `.table-responsive`. El popover destaca **nombre y apellido** y muestra el grado en color secundario, con unidad/email como subtítulo; si el email no resuelve cae a la variante `is-unknown`. Estilos en `SICEN-front/src/styles/inspector-badge.css`. |
| **Colección `vesselInspections`** | Modelo Mongoose (`SICEN-back/src/DAO/models/mongoose/vesselInspections.mongoose.js`) con `vesselId` (ref `vessels`), `arrivalDate`, **`inspectionDate`** (día de la diligencia, puede diferir del ingreso), `arrivalPort` (mayúsculas), `cialaPriority` (texto libre normalizable a 1 o 2), `inspectionPerformed`, **`inspectionPDF`** (URL pública del reporte), `deficiencies: [{ code, name, rule, actionsTaken: [Number], ISMrelated }]`, **`inspectors: [String]`** (emails en minúsculas de quienes firmaron la diligencia) y `metadata: { createdBy, lastModifiedBy }` (auditoría por email). Casi todos los campos son opcionales para soportar **placeholders**: al crear un buque de **Ultramar** (`POST /api/vessels`) el backend dispara `createPlaceholderInspectionForVessel(vesselId, user)` y queda una fila inicial vacía por buque elegible. `GET /years` y `GET /stats` excluyen placeholders filtrando por `arrivalDate: { $type: "date" }`. Cuando un alta real coincide con el `vesselId` de un placeholder, `createInspection` lo **absorbe** (actualiza el documento existente) para no acumular registros huérfanos. **Auto-tagging de `inspectors`**: cuando el cliente no envía explícitamente el campo y el registro pasa de `inspectionPerformed: false → true` (o se crea ya como `true`), el service agrega `req.user.email` al array. **Fechas en UTC**: las fechas se persisten como `Date` y representan **UTC midnight** porque `new Date("YYYY-MM-DD")` se interpreta así por ECMAScript; el frontend formatea con `timeZone: "UTC"` y el filtro por día construye el rango con `Date.UTC(...)` para que el match no dependa del huso del servidor. |
| **PDF de inspección** | Subida opcional desde el modal (≤ **1 MB**, sólo `.pdf`). Middleware: `uploadInspectionPdf` (`SICEN-back/src/middlewares/inspectionPdfUpload.middleware.js`) con validación por magic bytes. Los archivos viven **fuera de `public/`** (driver `local` → `SICEN-back/storage/inspectionsERP/`, o S3). En BD se guarda un path web `/uploads/inspectionsERP/...`; la descarga es **autenticada** vía `GET /api/files/inspectionsERP/:filename` (no hay `express.static` público de evidencias). Al reemplazar o quitar el PDF, la versión previa se archiva (`archiveStoredInspectionPdf` → `inspectionPDFPrevious`). Al anular una inspección el PDF se conserva. |
| **Gente de mar — Eliminar registro (`/base-gente-mar/eliminar`)** | Pantalla `SeafarerDeletePage.jsx` (sólo **admin** / **superAdmin**) con el mismo buscador que "Consultar y modificar" (DNI / pasaporte / CC): al encontrar persona muestra ficha (`SeafarerBasicDataTable`) y botón **Eliminar** que dispara `confirmDelete` con resumen HTML, advirtiendo que se eliminan también títulos, licencias, cursos, sanciones y observaciones asociadas. API: `DELETE /api/seafarers/:id` (`adminGuarded`). |
| **Patrón unificado de eliminación (`utils/confirmDelete.js`)** | Helper compartido con `confirmDelete({ resource, summaryHtml, extraNote })`, `notifyDeleteSuccess(msg)`, `notifyDeleteError(err, fallback)` y `escapeHtml`. SweetAlert2 con ícono `warning`, botón confirmar rojo "Sí, eliminar" a la derecha, "Cancelar" a la izquierda con `focusCancel`, advertencia "Esta acción no se puede deshacer". Aplicado en multas (vehículos/buques/personales), usuarios, gente de mar, unidades, buques, archivos de procedimientos y metadatos de gente de mar — reemplaza modales Bootstrap custom y `window.confirm`. Documentado en `.cursor/skills/delete-flow-pattern/SKILL.md`. |
| **Sitios externos en pestaña nueva** | AIS, Windy, GeoCatastro, OpenSeaMap, meteorología, cámaras, arribos y CIALA se abren con **`<a target="_blank" rel="noopener noreferrer">`** y el ícono `bi-box-arrow-up-right` (popover «Se abre en otra pestaña»). Las URLs de mapas están en `SICEN-front/src/constants/externalTools.js`. `/herramientas/:slug` ya no embebe un iframe: `ToolEmbedPage` solo ofrece el mismo enlace. El logo JPC del footer y del login es una imagen, sin enlace. Documentado en `.cursor/skills/iframe-modal-pattern/SKILL.md`. |
| **Gestión de usuarios (`/usuarios`)** | Panel para administradores con estadísticas agregadas (totales, oficiales/subalternos/civiles), tabla **«Usuarios por rol»** (conteos de todos los roles del esquema vía `summarizeUsersByRole`), tabla **«Usuarios por especialización»** (cantidad de usuarios con cada especialización activa; solo nombre en la columna, sin sigla; datos desde `states` en `GET /api/users`), y gráficos de barras por **unidad** y por **jerarquía** (Chart.js; paleta y ejes en `constants/usersChartTheme.js`, **adaptados al tema claro/oscuro**). Agregación en `summarizeUsersBySpecialization` (`constants/userAggregates.js`). Tarjeta **Borrar** alineada visualmente con el patrón de borrado de otras secciones. Las tarjetas del menú de acciones (crear / consultar / modificar / borrar) comparten el patrón visual de Gestión de buques: ícono Bootstrap en chip y títulos en mayúsculas. |
| **Roles de usuario** | Enum en Mongo (`users.role`): **`user`** (Funcionario de PNN), **`skipper`** (Náuta deportivo), **`seaman`** (Gente de mar), **`agency`** (Agente Marítimo), **`admin`** (Administrador), **`superAdmin`** (Super administrador). Labels y opciones de UI en `SICEN-front/src/constants/userRoles.js`; valores BD en `SICEN-back/src/constants/userRoles.js`. Los privilegios de panel (`adminGuarded`, gestión de usuarios, etc.) siguen limitados a **admin** / **superAdmin**. Solo un **superAdmin** puede asignar el rol `superAdmin`. Skill: `.cursor/skills/user-roles/SKILL.md`. |
| **Nuevo usuario (`/usuarios/nuevo`)** | El **rol** se elige con **orejetas** arriba del formulario (no un `<select>`). Según el rol cambian los campos: PNN/admin/agency/seaman → Grado + Unidad + Email; **Náuta deportivo** (`skipper`) → DNI/Pasaporte + Fecha de nacimiento + Teléfono + Email (sin Grado/Unidad). El email es la credencial de login en todos los casos. API `POST /api/users/createAndSendEmail` valida contra `USER_ROLE_SET` y, para skipper, exige `documentId` / `phone` / `birthDate` (persiste `FN`). Solo **superAdmin** puede asignar `superAdmin`. |
| **Gestión de unidades (`/gestion-unidades`)** | Tarjetas admin (sumar / modificar / borrar) con **imagen** e **icono**; borrado con borde de advertencia. Alta y edición (`SumarUnidadPage` / `ModificarUnidadPage`) incluyen **Puertos en jurisdicción** (`portsUnderJurisdiction[]`, líneas dinámicas vía `UnitJurisdictionPortsFields`). Al **modificar** una unidad sin PNG de escudo en disco, la API guarda la URL de escudo genérico (**PRENA**) y el front evita usar el avatar de usuario como placeholder. |
| **Gestión de buques (`/base-buques`)** | Hub con tarjetas **CREAR** → `/base-buques/nuevo`, **CONSULTAR** → `/base-buques/todos` (listado paginado; desde cada fila se abre **Certificados** → `/base-buques/certificados/:vesselId`), **MODIFICAR** → `/base-buques/editar` (misma lista que consultar) y formulario `/base-buques/editar/:vesselId`, **BORRAR BUQUE** → `/base-buques/eliminar` (solo **admin** / **superAdmin**: tarjeta con borde de advertencia y ruta protegida). El alta y la edición comparten **`ShipRegistrationForm.jsx`** (mercante ultramar o cabotaje, y deportivo; listas y valores por defecto en `SICEN-front/src/constants/`). Tras enviar el formulario o ante errores de validación, la vista hace **scroll al inicio** (`SICEN-front/src/utils/scrollPageToTop.js`). **Certificados:** fechas en `input type="date"` (ISO); utilidades en `SICEN-front/src/utils/dateDdMmYyyy.js` para mostrar en tabla y aceptar registros antiguos en `dd/mm/aaaa`; presets definidos en código más **otros certificados** agregables por el usuario, persistidos en Mongo (`extraCertificatePresetKeys`) vía API `POST /api/vessels/by-business-id/:id/extra-certificate-presets`. En la **tabla de vencimientos** de esa pantalla, las celdas con fecha **anterior al día actual** se muestran en **rojo** (texto destacado y fondo suave) y las que vencen **hoy o en los próximos 30 días** en **amarillo/naranja**; a continuación de la fecha hay un ícono de alerta (`bi-exclamation-triangle-fill`) que al **hover** (o foco) abre un **popover** de Bootstrap 5 con el texto «Certificado vencido» o «Certificado próximo a vencer». El criterio de días se calcula en calendario local con **`certificateExpiryUrgency`** en el mismo util de fechas; los popovers se inicializan en `ShipCertificatesPage.jsx` sobre el contenedor de la tabla y se destruyen al actualizar filas. El módulo reemplaza la pantalla única previa `BaseBuquesPage.jsx`. |
| **Gente de mar (`/base-gente-mar`)** | Hub con tarjetas: **INGRESAR PERSONA** → `/base-gente-mar/nuevo` (`SeafarerCreateForm.jsx`): identificación con **DNI** y **credencial cívica** obligatorios (serie + número); **pasaporte** y **datos morfológicos** (cabello, ojos, cutis, altura en cm) opcionales, **género** (masculino/femenino), **tipo de sangre** (grupo A/B/AB/O y factor Rh +/−), carnés de salud/vacunación y contacto; **sin libreta de embarque** en el alta (se registrará como licencia). **CONSULTAR Y MODIFICAR** → `/base-gente-mar/todos`: búsqueda por DNI, pasaporte o CC (`GET /api/seafarers/by-document`; query `ccSeries`/`ccNumber` si tipo CC); ficha con títulos, licencias (`heldLicenses` + histórico), cursos, sanciones y observaciones; columnas **Renovaciones** y checkbox **Renovación** al editar (`renewalsCount` / `isRenewal`). Scroll a sección tras guardar título o licencia. **METADATOS** → catálogos y listados de cursos/sanciones. Esquema Mongoose en `seafarers.mongoose.js` (`identificationDocuments`, `morphologicalData`, `personalData.bloodType`; `maritimeFitness` sin `seamanBook`). Registros antiguos con `document.type`/`number` siguen siendo buscables y visibles en consulta. |
| **Gestión de multas (`/multas`)** | Hub con tres tipos de multa: **Multas de vehículos terrestres** → `/multas/vehiculos`, **Multas de buques** → `/multas/buques` y **Multas personales** → `/multas/personales` (`FinesManagementPage.jsx`, grid `row-cols-1 row-cols-md-2 row-cols-lg-3`, imágenes en `public/img/`: `carFinesMenu.jpg`, `shipFinesMenu.jpg`, `personalFinesMenu.jpg`). |
| **Multas vehículos (`/multas/vehiculos`)** | **Menú** rediseñado con tres tarjetas: **CARGAR MULTA** → `/multas/vehiculos/nueva` (`createCarFine.jpg`), **CONSULTAR Y MODIFICAR** → `/multas/vehiculos/todas` (`readCarFine.jpg`) y **ANULAR MULTA** → `/multas/vehiculos/anular` (`deleteCarFine.jpg`). **Alta** (`CarFineFormPage.jsx`): combobox de **Marca** con búsqueda y opción **«Otra»** (catálogo `constants/carBrands.js`, leyenda dinámica «Especificar la marca al ingresar el modelo» y estilos `styles/car-brand-combobox.css`); **Modelo** y **Matrícula** se convierten a mayúsculas y la matrícula no admite espacios (ni siquiera al pegar); **Pruebas** son **3 inputs** independientes de `.jpg` ≤ **5 MB** cada uno; tras enviar se hace scroll al mensaje de éxito/error. **Consulta y modificación** (`AllCarFinesPage.jsx`): tarjetas paginadas (`CarFineCard.jsx`, dos por fila en desktop, una por fila en tablet/abajo) con lightbox de pruebas (`CarFineProveViewer.jsx`); el indicador de **estado** es un botón que abre un modal para cambiar a *pendiente / pagada / cancelada / desestimada* (en pantalla se muestra `DESESTIMADA` cuando el estado es `dismissed`), y un botón contiguo abre el modal de **edición de datos** (todos los campos excepto el estado) con las mismas reglas que el alta y posibilidad de **reemplazar/eliminar** las pruebas slot a slot (queda obligatorio mantener al menos una). **Anulación** (`VoidCarFinePage.jsx`): búsqueda por número, muestra la tarjeta completa (`CarFineCard` en modo lectura) y un botón **ANULAR** que abre `VoidReasonModal` y exige un motivo; la multa y sus pruebas se conservan (ver «Integridad de la evidencia»). Mantenido: `min` y bloqueo de teclas negativas en campos numéricos (`SICEN-front/src/utils/nonNegativeNumberInput.js`). |
| **Multas de buques (`/multas/buques`)** | Módulo replicado a partir de multas vehiculares. **Menú** (`ShipFinesMenuPage.jsx`) con tres tarjetas: **CARGAR MULTA** → `/multas/buques/nueva` (`createShipFine.jpg`), **CONSULTAR Y MODIFICAR** → `/multas/buques/todas` (`readShipFine.jpg`) y **ANULAR MULTA** → `/multas/buques/anular` (`deleteCarFine.jpg`). Datos del buque: **OMI** (numérico, sin decimales ni espacios) y **Matrícula del buque** (`ship_reg_number`, mayúsculas, sin espacios). Misma lógica de pruebas (3 `.jpg` ≤ 5 MB), modal de estado, modal de edición con reemplazo de fotos, y borrado con confirmación. Componente de tarjeta: `ShipFineCard.jsx`. Reutiliza `CarFineProveViewer.jsx` y los estilos `car-fine-card.css`. |
| **Multas personales (`/multas/personales`)** | Módulo análogo al de vehículos/buques pero apuntado a **personas individuales** (`PersonalFinesMenuPage.jsx` con `createPersonalFine.jpg`, `readPersonalFine.jpg`, `deleteCarFine.jpg`). Datos del infractor: **DNI** (6–9 dígitos; admite extranjeros), **Nombre**, **Apellido**, **Nacionalidad**, **Fecha de nacimiento** (no permite fechas futuras; se calcula la edad para mostrar), **Sexo** registral (`M`/`F`/`X`) y **Teléfono**/**Dirección** opcionales. Misma lógica de pruebas (3 `.jpg` ≤ 5 MB), modales de estado y edición, búsqueda paginada (`AllPersonalFinesPage.jsx`) y borrado con confirmación (`VoidPersonalFinePage.jsx`). Componente: `PersonalFineCard.jsx` con formateo de DNI tipo `1.234.567-8`. |
| **DNI en lugar de C.I.** | Para no endurecer la validación con reglas locales (foreigners también pueden ser multados), todas las etiquetas, mensajes y hints visibles dicen **«DNI»** (antes «C.I.»). Las claves de datos (`person_ci`, `owner_ci`) y los identificadores de campos del DOM se mantienen para preservar los documentos ya almacenados; la validación numérica de 6–9 dígitos en multas personales sigue vigente. La búsqueda interna de gente de mar por `document.type: "Cédula de identidad"` no cambia (es valor de datos en Mongo, no UI). |
| **Integridad de la evidencia (huella SHA-256 y anulación)** | Cada archivo de evidencia calcula su **SHA-256** al subirse (`SICEN-back/src/utils/evidenceHash.js`, `node:crypto`, sin librerías) y se guarda junto al documento: multas en `fine_proves_evidence[]`, inspecciones en `inspectionPDFEvidence`, y documentos de identidad / propiedad en `identityDocument` / `proofDocument` (`sha256`, `size`, `mimeType`, `uploadedBy`, `uploadedAt` en UTC con la hora del servidor; el MIME y el tamaño los mide el servidor, no el cliente). `verifyFileSha256(ruta, hash)` compara un archivo contra su huella. Multas (vehículos, buques, personales) e inspecciones **no se borran**: se **anulan** con `voidedAt`, `voidedBy` y `voidReason` (`utils/voidRecord.js`); los listados, conteos y estadísticas las excluyen por defecto y `?voided=include\|only` (solo **admin** / **superAdmin**) las muestra. Los números de multa de registros anulados no se reutilizan. Las multas guardan además `fine_datetime_utc` (Date UTC calculado desde `fine_date` + `fine_time` asumiendo hora de Uruguay, UTC-3; los textos originales se conservan). Migración de datos viejos: `npm run backfill:evidence` (`SICEN-back/scripts/backfillEvidence.js`), idempotente; por defecto solo informa (dry-run) y escribe con `EVIDENCE_BACKFILL_APPLY=true`; `EVIDENCE_BACKFILL_VERIFY=true` además re-verifica los hashes guardados. Los archivos de `SICEN-back/storage/` no se versionan en git. Doc: [`docs/dominio-maritimo-y-evidencia-digital.md`](docs/dominio-maritimo-y-evidencia-digital.md). PR [#26](https://github.com/clissic/SICEN/pull/26). |
| **Cadena de custodia** | Audit log append-only encadenado (`prevEntryHash` → `entryHash` SHA-256) en `custodyAuditLogs`; sin endpoints de update/delete. Acciones: upload/view/download/edit/replace/void/pin/export/etc. API admin: `GET /api/custody/entity/:type/:id`, `GET /api/custody/verify`; script `npm run verify:custody`; UI `/evidencia-digital/custodia`. Al reemplazar pruebas/PDF el archivo anterior queda como `*.prev-...` en `fine_proves_previous` / `inspectionPDFPrevious`. PR [#27](https://github.com/clissic/SICEN/pull/27). Skill: `custody-chain-pattern`. |
| **Datos de origen (AIS / providers / sims)** | Persistencia de mensajes AIS crudos (NMEA/AISStream), respuestas Skylight/GFW y corridas SAR/HC con hash, TTL configurable y **fijación a caso** (`POST /api/originData/pin` / `unpin`). Los paquetes ZIP solo incluyen origen **fijado**. Si el índice `expireAt_1` quedó plano (sin TTL), repararlo con `npm run repair:origin-ttl-indexes` (dry-run por defecto, sin crear índices; apply con `ORIGIN_TTL_BACKUP_FILE` = archive o directorio mongodump verificado de las cuatro colecciones + `ORIGIN_TTL_INDEX_APPLY=true`). Detalle: [`docs/dominio-maritimo-y-evidencia-digital.md`](docs/dominio-maritimo-y-evidencia-digital.md) § 5.1.1–5.1.2. PR [#28](https://github.com/clissic/SICEN/pull/28). Skill: `origin-data-retention`. |
| **Almacenamiento S3 / compatible** | `STORAGE_DRIVER=local` (default) o `s3` (AWS, MinIO, Garage): bucket privado, URLs firmadas, SSE configurable, metadatos en Mongo. Ejemplo: `docker-compose.s3-example.yml`. PR [#29](https://github.com/clissic/SICEN/pull/29). Skill: `evidence-s3-storage`. |
| **Paquete exportable de evidencia** | ZIP firmado Ed25519 (manifest, `report.html`, custodia, origen fijado, `SHA256SUMS`, `SIGNATURE.json`) desde Custodia o `/api/evidence-packages`. Verificación: `npm run verify:evidence-package`. **ML-DSA pendiente**. PR [#30](https://github.com/clissic/SICEN/pull/30). Skill: `evidence-package-pattern`. |
| **Pruebas de multas — naming `<fine_number><N>.jpg`** | Los archivos de pruebas de **vehículos**, **buques** y **personas** se guardan con el patrón `<fine_number><N>.jpg` (p. ej. la multa 42 produce `421.jpg`, `422.jpg`, `423.jpg` bajo el driver de storage / propósito correspondiente). El número se **reserva** antes de subir: `getNextCarFineNumber()`, `getNextShipFineNumber()` y `getNextPersonalFineNumber()`; los controladores renombran temporales con `renameProveFilesByFineNumber(...)`. En ediciones, `applyProveUpdatesForFine(...)` versiona el slot reemplazado/retirado como `*.prev-...` en `fine_proves_previous` (no borra la evidencia previa del flujo normal). Al anular una multa las pruebas físicas se conservan. Descarga autenticada vía `GET /api/files/...` (paths históricos `/uploads/...` en BD se reescriben en el front). |
| **Solicitar cuenta (login)** | Botón **Solicitar cuenta** en `/login` abre el wizard modal `NewAccountRequestModal` (3 pasos: tipo → datos → confirmación). Tipos en `newAccountTypes.js`: **Funcionario PNN** y **Náuta deportivo** habilitados; **Agente Marítimo** y **Gente de mar** deshabilitados («Próximamente»). Formulario PNN: grado, unidad (`GET /api/units/public`), cargo, email, mensaje. Formulario náuta: DNI/pasaporte, fecha de nacimiento, teléfono, email, mensaje. Paso 3 explica que un administrador revisará la solicitud y responderá al email ingresado. API: `POST /api/users/newAccount`. El correo interno incluye **«Crear cuenta con estos datos»** → `/usuarios/nuevo?prefill=…` y **«Rechazar solicitud»** → `/usuarios/rechazar-solicitud?token=…` (HMAC, 30 días; solo **admin**/**superAdmin**). Al confirmar el rechazo, `POST /api/users/rejectAccountRequest` envía al solicitante un aviso de no aprobación (footer: si no pidió cuenta en SICEN, ignore el mensaje). Utilidades: `newUserPrefill.js`, `accountRequestReject.js`. La ruta legacy `/solicitar-cuenta` redirige al login y abre el modal. **Recuperar contraseña** también es modal (`ForgotPasswordModal`). |
| **PWA (instalable)** | La SPA se empaqueta como **Progressive Web App** (`vite-plugin-pwa`, `registerSW` en `main.jsx`, `display: standalone`, meta Apple y `viewport-fit=cover` en `index.html`). «Añadir a inicio» / Instalar app abre SICEN sin barra del navegador (útil en mobile para El Centinela). Skill: `.cursor/skills/sicen-pwa/SKILL.md`. |
| **El Centinela (`/centinela`)** | Mapa Leaflet **a pantalla completa** (sin `Layout`). **Desktop:** barra superior de marca (PNN + Centinela/JPC), FABs izquierda (Inicio, tema, Capas, zoom unido), **dock** inferior (`CentinelaMarineToolsBar`: medio marino + herramientas) y stack derecho alineado con Capas (listas Skylight/FIU/mediciones + **un FAB reloj por buque** teñido con el color del trazo de historial). **Ventanas fijas:** varias `CentinelaDetailWindow` (AIS, Skylight, FIU, Posicionamiento SICEN) con foco/dim y borde de acento si hay dossier; herramientas en `CentinelaFloatingToolWindow` (arrastre, minimizar); **z-index fijo** 5000/5010 por encima de FABs/menús. **Buscador** fijo arriba-derecha (`CentinelaVesselSearch`: nombre / MMSI / OMI). Capas: grilla, seamarks, batimetría GEBCO, viento/corrientes/olas (Open-Meteo), **Inteligencia marítima** (AIS SSE: AISStream + Skylight last-known + identidad GFW; eventos GFW/Skylight/FIU), **Posicionamiento SICEN** (movimientos `inTransit`), zonas/brevets/**límites marítimos** (`/api/maritimeBoundaries`: 12/24 MN, ZEE, J.E. 2/7 MN), medir / marcadores / zonas / **mediciones** (`/api/mapMeasurements`), simulación **HC** y deriva **SAR** (`SICEN-sim`, `/api/hc`, `/api/sar`). **Dossier:** varios historiales en paralelo (`SkylightVesselDossierPanel` + track coloreado); STS = rendezvous Skylight **+** STS FIU por MMSI/OMI en `POST /api/skylight/vessel-dossier` (body `imo` opcional); clic en STS del dossier abre ficha FIU. Coordenadas **DMS**; manual in-app (`CentinelaHelpModal`). Base CARTO (`VITE_CARTO_API_KEY` opcional). Skills: `centinela-map-pattern`, `centinela-detail-window`, `geo-dms-format`. Detalle en § *Implementaciones pendientes* → El Centinela. |
| **Portal náuta (`/skipper/*`)** | Rol **`skipper`**: sección propia en **`/home`** (estado de despacho, solicitar/cancelar, reportar arribo, aviso de emisión GPS en tránsito) y rutas **`/skipper/solicitar-despacho`**, **`/skipper/mi-documentacion`**, **`/skipper/mis-barcos`**. Vinculación cuenta ↔ ficha gente de mar: **`/api/seafarer-links`** (documento de identidad, aprobaciones staff, desvinculación). Administración de buques deportivos: **`/api/vessels/deportivo/*`** (náuta) y **`/api/vessels/admin-requests/*`** / **`…/administrators`** (staff). Skills: `skipper-seafarer-link`, `skipper-vessel-admin`, `sport-movements-pattern`, `sport-movement-tracking`. |
| **Sistemas externos (`/herramientas`)** | Una sola pantalla con tres bloques: **Aplicaciones de mapas** (AIS, Windy, GeoCatastro y **Carta náutica** OpenSeaMap, todos en pestaña nueva), **Información meteorológica** (enlaces a SOHMA, TCP y meteograma Montevideo, con imágenes en tarjetas) y **Otras herramientas** (cámaras Antel TV, consulta arribos ANP). Iconos en tarjetas; imágenes de apoyo en mapas y cámaras/arribos. El acceso desde el inicio está bajo **Ayudas al navegante**. |
| **Mi Unidad (`/mi-unidad`)** | En el resumen de la unidad, junto al teléfono se muestra el **email de sala de radio** (`emailRadio`) con enlace `mailto:` cuando existe. Áreas de interés en `miUnidadAreas.js`: **CENTRO DE CONTROL**, **SECRETARÍA**, **MOVIMIENTOS DEPORTIVOS** → `/mi-unidad/areas/movimientos-deportivos`, **PUERTO CAPURRO**, **DEPTO. CONTROL PESQUERO**. Las áreas que aún no tienen módulo propio siguen el placeholder `MiUnidadAreaPage.jsx`. |
| **Movimientos deportivos — hub** | Menú con **tres** tarjetas (`SportMovementsMenuPage.jsx`, `row-cols-md-3`): **DESPACHOS**, **ARRIBOS** ("En tránsito esperados y buques arribados.") y **DEMORADOS**. Comunicación entre prefecturas vía **Prefectura a informar** (`destinationUnit` = `units.acronym`). Ruta legacy `…/arribados` → redirect a `…/arribos`. Skill: `.cursor/skills/sport-movements-pattern/SKILL.md`. |
| **Movimientos deportivos — Despachos** | `SportMovementsDispatchesPage.jsx`. Buscador nombre/matrícula vía `GET /api/vessels/by-type/Deportivo/search` (≥ 2 caracteres, debounce, máx. 15 resultados; no descarga el catálogo completo). La tarjeta del buque seleccionado muestra matrícula, tipo, puerto, bandera, documentación/categoría deportiva, propietario, año, indicativo, dimensiones, arqueo y capacidad antes de **Registrar movimiento**. El botón consulta disponibilidad y abre `SportMovementFormModal` si está libre. Tablas origen: **pendientes/vencidos** y **confirmados** (eliminar confirmado con motivo). |
| **Movimientos deportivos — formulario de alta/edición** | `SportMovementFormModal.jsx`: Fecha, Hora de ingreso, ETA, Prefectura de destino (`destinationUnit`), Puerto despacho y Puerto destino (selects desde `portsUnderJurisdiction` de la unidad del usuario y de la de destino, respectivamente); sección **Prefecturas a informar** solo con filas dinámicas de tránsito (`informedUnits[]`, sin duplicados ni repetir destino); patrón por CI (brevet `UY_BD` obligatorio); acompañantes Nombre+CI. El snapshot del patrón guarda `phone`/`email`/`address`. El modal usa un `<form>` flex con altura máxima y `.modal-body { overflow-y: auto }` para permitir scroll aun con formularios largos. |
| **Movimientos deportivos — ciclo de vida** | Alta → `standBy` + validez **24 h** (`expiresAt`). Sin confirmar → `expired` (lazy). Confirmar salida → `inTransit` (visible en destino). Renovar (solo vencidos) → nuevo plazo 24 h. **Confirmar arribo** (ARRIBOS) o **Cerrar caso** (DEMORADOS) → `closed` con `closureOutcome` (`arrived` = Arribado; `maritimeIncident` = Siniestrado), `closureNotes`, `closedAt`. **Eliminar confirmado** (DESPACHOS, unidad origen) → `cancelled` con `cancellationReason` (obligatorio) y `cancelledAt`; sale de arribos/demorados y libera buque/patrón. **Unicidad abierta:** mientras el status sea `standBy`/`expired`/`inTransit`, buque y patrón no pueden figurar en otro despacho. |
| **Movimientos deportivos — Arribos** | `SportMovementsArrivalsPage.jsx`, dos tablas destino: **Buques en tránsito** (Esperado; íconos Contacto del patrón → `SportMovementSkipperContactModal`, Confirmar arribo → modal modo `confirmArrival`, outcome fijo `arrived` + observaciones) y **Buques arribados** (`closed`: Arribado/Siniestrado, fecha, observaciones). |
| **Movimientos deportivos — Demorados** | `SportMovementsDelayedPage.jsx`, dos tablas: **Demorados pendientes** (ETA vencida; destino **o** tránsito en `informedUnits`; ícono Contacto del patrón; **Cerrar caso** solo si la unidad del usuario es destino) e **Historial de demorados resueltos** vía `GET /closed?onlyDelayed=true` (solo cierres con `closedAt >= eta`; los arribos a tiempo siguen solo en ARRIBOS). |
| **Movimientos deportivos — Seguimiento GPS** | Tras confirmar despacho (`inTransit` + `tracking.active`), el náuta vinculado al buque emite posiciones (~60 s) vía `POST /api/sportMovements/:id/positions` (`source: browser`). Backend: histórico `sportMovementPositions`, monitor 60 s (sin señal **5 min** por buckets repetibles + ETA vencida), inbox y email a origen/destino/tránsito, SSE `/tracking/stream`. **El Centinela:** capa **Posicionamiento SICEN** (popups DMS, contacto del patrón, historial con mapa temático). **PNN:** badges de comunicación y panel de detalle. Emisor web: `useSportMovementPositionEmitter` + cola IndexedDB (requiere SICEN abierto; no emite con pestaña cerrada). **Doc completa:** `docs/seguimiento-gps-movimientos-deportivos.md` (incluye sección de apps nativas Android/iOS para emisión continua). Skills: `sport-movement-tracking`, `geo-dms-format`. |
| **Notificaciones** | Colección `notifications` (1 doc por usuario). Fan-out con `notifyAudience` (`unit` hoy; `user` listo a futuro). Demorados: `materializeDelayedNotifications` (idempotente vía `delayedNotifiedAt` + `dedupeKey`). API `/api/notifications` (listado, unread-count, mark read / read-all). UI: `NotificationsBell` al lado del switch de tema en `Layout` (badge de no leídas, poll cada 5 min; en desktop popover «Notificaciones»; en mobile, panel expandible dentro del menú chevron con labels «Notificaciones» / «Cerrar sesión»). Skill: `.cursor/skills/notifications-pattern/SKILL.md`. |
| **Popovers UI (`data-sicen-popover`)** | Sustituye tooltips nativos `title` en botones/íconos/textos truncados. Hook `useDocumentSicenPopovers` montado en `Layout` (Bootstrap Popover, trigger **solo hover**, `container: body`). Atributos: `data-sicen-popover`, opcional `data-sicen-popover-placement`. No convertir props React `title` ni `title` de iframes. Skill: `.cursor/skills/popover-pattern/SKILL.md`. |
| **Procedimientos (Mi unidad → divisiones I/II, Capital humano)** | Listado de PDF/Word con **fecha** (mtime en disco) y **tamaño** bajo el nombre del archivo. **Subir** y **eliminar** archivos: solo en UI para **admin** y **superAdmin**; la API (`POST`/`DELETE` bajo `/api/unit-files/...`) exige el mismo rol. |
| **Modelo de usuario — especializaciones** | Subdocumento **`states`**: `{ name, isActive, lastModify, modifyBy }[]`, valor por defecto al crear con las ocho especializaciones en `false` (`buildDefaultUserStates()`). Cada habilitación lleva **auditoría propia**: `lastModify` (fecha/hora del último cambio) y `modifyBy` (email de quien lo hizo). Al actualizar un usuario, `applyUserStatesModification(existing.states, incoming, user.email)` stampa `lastModify`/`modifyBy` **sólo en las habilitaciones cuyo `isActive` cambió**; las demás conservan su auditoría previa. Códigos de referencia (no persistidos en BD): OSERP, COTEC, IEMEB, OFIAM, PBIP, IGS, ODEBU, JUSUM. Nombres largos en `DEFAULT_USER_STATE_NAMES` (`SICEN-back/src/constants/userStates.js`). El estado **"Oficial Supervisor por el Estado Rector de Puertos"** (OSERP) activo identifica a los inspectores: `getInspectionStats` cruza el array **`inspectors`** de cada inspección con la lista de OSERP activos para construir el ranking del menú. Cuando una inspección tiene varios inspectores, cada uno suma 1 a su contador (`count`, `countP1`, `countP2`) pero el total general (`totalInspections`) la cuenta una sola vez. |
| **Rutas no definidas** | Cualquier path que no coincida con las rutas de la SPA muestra la página **404** (`NotFoundPage`) con imagen `public/img/404.png` y enlace al inicio o al login según sesión. |
| **Servidor (`SICEN-back/src/app.js`)** | Si falta el build del front y el navegador pide un `.js`/`.css` bajo `/assets/`, la respuesta ya **no** devuelve `index.html` (evita el error de MIME «expected JavaScript»); conviene siempre generar `SICEN-front` → `SICEN-back/public` antes de servir en producción. |

## Requisitos

- **Node.js** (recomendado: LTS actual) y **npm**.
- **MongoDB** accesible (p. ej. Atlas). La base usada por el código se llama **`SIGMU_DB`** (nombre histórico en `app.js` / conexión).

## Instalación

```bash
# Raíz (Prettier)
npm install

# Backend
cd SICEN-back && npm install

# Frontend
cd ../SICEN-front && npm install
```

## Variables de entorno

Solo hace falta configurar archivos en **`SICEN-back/`** (API) y, para El Centinela sin watermark CARTO, también en **`SICEN-front/`** (`VITE_CARTO_API_KEY`). El servidor carga:

- **`SICEN-back/.env.development`** cuando corrés en modo desarrollo (`npm run dev` → `--mode DEVELOPMENT`).
- **`SICEN-back/.env.production`** cuando corrés **`npm start`** (`--mode PRODUCTION`).

Los archivos `.env*` están en **`.gitignore`**. Para crearlos rápido:

```bash
cd SICEN-back
copy .env.example .env.development
copy .env.example .env.production
```

Luego completá los valores según tu entorno (y recordá que **`JWT_SECRET` es obligatorio en producción**).

| Variable | Uso |
|----------|-----|
| `PORT` | Puerto HTTP del servidor (por defecto `3000`). |
| `JWT_SECRET` | Firma de tokens. **Obligatoria en producción**; si falta, el proceso termina. En desarrollo puede omitirse (se usa un valor por defecto inseguro solo para local). |
| `JWT_EXPIRES_IN` | Caducidad del access token (default `8h`). |
| `TRUST_PROXY` | Confianza en cabeceras `X-Forwarded-*` (Express `trust proxy`). **Default seguro: `false`**. Detrás de Tailscale Funnel / nginx / Cloudflare usá `1` (un hop) para que el rate limit de login vea la IP real. También acepta `true`, un número de hops o una lista de IPs/subnets separadas por coma. |
| `MFA_ENCRYPTION_KEY` | Cifrado AES-256-GCM del secreto TOTP de admin. **Obligatoria en producción** (distinta de `JWT_SECRET`); si falta, el proceso termina. |
| `MFA_CHALLENGE_EXPIRES_IN` | Caducidad del token de desafío entre login y TOTP (default `5m`). |
| `MONGO_URI` | Host/esquema Mongo (obligatoria en producción). **Sin** usuario ni contraseña en la URI. Atlas o el contenedor local; **no** hay cluster hardcodeado. |
| `MONGO_USER` / `MONGO_PASSWORD` | Credenciales Mongo. El backend las inserta en `MONGO_URI` al conectar. `MONGODB_PASSWORD` sigue como alias legacy. |
| `LOGGER_ENV` | `development` \| `production` (formato de logs). |
| `LOG_TO_FILE` | `true` escribe `errors.log` (solo local). `false` o contenedor Docker → stdout/stderr. |
| `API_URL` | URL base pública (emails, enlaces). |
| `PUBLIC_APP_URL` | Opcional; si existe, tiene prioridad sobre `API_URL` para la URL pública de la app (sin barra final). |
| `GOOGLE_EMAIL` / `GOOGLE_PASS` | Credenciales Nodemailer (p. ej. Gmail con app password). |
| `CORS_ORIGIN` | Orígenes permitidos separados por **coma**. **Obligatorio en producción** (el proceso termina si falta). En desarrollo, si no se define, se usan `localhost`/`127.0.0.1` al `PORT` y `http://localhost:5173` (Vite). |
| `AIS_STREAM_API_KEY` | API key de AISStream para la capa AIS de El Centinela (solo backend). |
| `SKYLIGHT_API_KEY` | API key de Skylight (detecciones satelitales / IUU) para El Centinela (solo backend). |
| `GFW_API_TOKEN` | Token Bearer de Global Fishing Watch para enriquecer OMI/identidad en la capa AIS (uso no comercial; solo backend). |
| `AIS_BBOX` | Opcional; bbox AIS `latMin,lonMin,latMax,lonMax` (default Río de la Plata). |
| `SKYLIGHT_BBOX` | Opcional; bbox Skylight `latMin,lonMin,latMax,lonMax` (Uruguay + Río de la Plata / Atlántico). Si vacío, usa `AIS_BBOX` o el default del código. |
| `FIU_IUU_BBOX` | Opcional; bbox fallback FIU LAC IUU `latMin,lonMin,latMax,lonMax` (default LAC amplio). El front suele enviar el viewport. |
| `FIU_IUU_CACHE_TTL_MS` | Cache del proxy FIU IUU (default 5 min). |
| `WIND_CACHE_TTL_MS` | Cache del proxy de viento Open-Meteo (default 10 min). |
| `CURRENTS_CACHE_TTL_MS` | Cache del proxy de corrientes marinas (default 10 min). |
| `WAVES_CACHE_TTL_MS` | Cache del proxy de oleaje (default 10 min). |
| `BATHYMETRY_CACHE_TTL_MS` | Cache del proxy GEBCO / OpenTopoData (default 7 días). |
| `GITHUB_LOGIN_SECRET`, `PERSISTENCE`, variables Twilio | Declaradas en `env.config.js`; reservadas u opcionales según evolución del proyecto. |
| `SENTRY_DSN` | DSN de Sentry del backend (opcional). Vacío = no se inicializa; la API sigue igual. |
| `SENTRY_ENVIRONMENT` | Environment de Sentry (fallback: `NODE_ENV` / `--mode`). |
| `SENTRY_TRACES_SAMPLE_RATE` | Sample rate de traces (0–1; default `0.1`). `sendDefaultPii: false` + redacción de Authorization/Cookie/JWT/passwords/MFA. |
| `ORIGIN_DATA_ENABLED` | Persistencia de AIS crudo / providers / sims (default `true`). |
| `AIS_RAW_TTL_DAYS` / `PROVIDER_RESPONSE_TTL_DAYS` / `SIMULATION_RUN_TTL_DAYS` | TTL de datos de origen no fijados (defaults 7 / 30 / 90). Unpin recalcula `expireAt` desde la fecha original del registro. |
| `AIS_SIGNAL_GAP_MINUTES` | Umbral de hueco de señal AIS (default 15). |
| `STORAGE_DRIVER` | `local` (default) o `s3`. Con `s3`: `S3_BUCKET`, `S3_REGION`, opcional `S3_ENDPOINT` / path-style / SSE. |
| `EVIDENCE_PACKAGE_PRIVATE_KEY` / `EVIDENCE_PACKAGE_PUBLIC_KEY` | PEM Ed25519 para firmar el ZIP de evidencia. Vacío = generación deshabilitada. `EVIDENCE_PACKAGE_SIGNING_ALG=ed25519` (ML-DSA pendiente). |

**Frontend (`SICEN-front/`):** Vite solo expone variables `VITE_*` (ver `.env.example`). Se incrustan al hacer `npm run dev` / `npm run build`.

| Variable | Uso |
|----------|-----|
| `VITE_CARTO_API_KEY` | Key de basemaps CARTO. Se agrega como `?key=` a las URLs Voyager / `dark_all` de El Centinela y quita el watermark. Visible en el navegador. |
| `VITE_SENTRY_DSN` | DSN de Sentry del frontend (opcional). Vacío = no se inicializa. Se embebe en **build time**. |
| `VITE_SENTRY_ENVIRONMENT` | Environment de Sentry en el front (fallback: `import.meta.env.MODE`). |
| `VITE_SENTRY_TRACES_SAMPLE_RATE` | Sample rate de traces del front (0–1; default `0.1`). Sin Session Replay. |

## Docker y Despliegue

SICEN incluye soporte Docker para despliegue con backend, frontend (compilado y servido por Express) y simulador de derrames HC. El stack está pensado para un servidor Debian/Linux con Docker (demo local con MongoDB o producción con Mongo Atlas).

### Estructura de contenedores

| Servicio | Imagen | Rol | Puerto |
|----------|--------|-----|--------|
| **`back`** | `sicen-back:latest` | Backend Express + frontend React (SPA estática) | 3000 (bound a `127.0.0.1`) |
| **`sim`** | `sicen-sim:latest` | Simulador de derrames HC (FastAPI + OpenDrift) | 8091 (interno) |
| **`mongo`** | `mongo:8.0` | Base de datos MongoDB (perfil demo opcional) | 27017 (bound a `127.0.0.1`, solo perfil demo) |

El contenedor `back` usa **`node:24.22.1-alpine`**. El stage de front corre **Vite 8** (`npm ci` con devDependencies: vite, plugin-react, esbuild, PWA) y escribe a `../SICEN-back/public` (el `outDir` de `vite.config.js`, no `dist/`). Ese output se copia a `public/` del runtime Express. En producción, apuntás a Mongo Atlas con **`MONGO_URI`** en esquema `mongodb+srv` (host del cluster, **sin** credenciales en la URI) más `MONGO_USER` / `MONGO_PASSWORD`, y no hace falta el contenedor `mongo`. Los logs del back van a **stdout** (`LOG_TO_FILE=false`): `docker compose logs -f back`. El rootfs es read-only, así que Winston no escribe `errors.log` dentro de la imagen.

### Hardening aplicado

- **Rootfs read-only** (`read_only: true`) con `tmpfs` para `/tmp` y cache. Logs de aplicación a **stdout/stderr** (`LOG_TO_FILE=false`).
- **Usuario no-root** en todas las imágenes (`sicenapp` uid 10001, `sicensim` uid 10002).
- **Capabilities mínimas** (`cap_drop: [ALL]`), `no-new-privileges:true`.
- Solo el directorio **`SICEN-back/storage`** (avatares, multas, PDFs de inspecciones, etc.) se monta con escritura.
- El puerto del backend se bind a **`127.0.0.1`** por defecto (usa un proxy inverso o túnel Cloudflare para exponer públicamente).
- El puerto del simulador **no** se expone al host; back y sim se comunican por la red interna de Docker.
- `.dockerignore` excluye `.env` con secretos, `node_modules`, archivos de desarrollo y testing.

### Build y ejecución

```bash
# 1. Copiá .env.example a .env en la raíz del repo y reemplazá los changeme
cp .env.example .env
# Editá .env: JWT_SECRET, MFA_ENCRYPTION_KEY, MONGO_URI, MONGO_USER, MONGO_PASSWORD, CORS_ORIGIN, MONGO_INITDB_ROOT_PASSWORD, claves de APIs, etc.

# 2. Construí las imágenes
docker compose build

# 3. Levantá el stack (back + sim, sin mongo)
docker compose up -d

# 4. (Opcional) Levantá el stack con MongoDB local para demo/desarrollo
docker compose --profile demo up -d

# 5. Verificá los logs y la salud de los contenedores
docker compose logs -f back
docker compose ps
```

Para actualizar solo el código sin recrear volúmenes:

```bash
git pull
docker compose build back sim
docker compose up -d --no-deps back sim
```

### Variables de entorno para Docker

El archivo **`.env`** en la raíz del repo es leído por `docker-compose.yml` para inyectar variables en los contenedores. Podés usar **`.env.example`** como plantilla.

Los secretos en `docker-compose.yml` se interpolan como `${VAR:?mensaje}` **sin valores por defecto**: si faltan en `.env`, Compose aborta. En `.env.example` figuran como `changeme`; reemplazalos antes de levantar el stack.

**Secretos obligatorios:**
- `JWT_SECRET` — firma de tokens JWT (generar con `openssl rand -hex 32`)
- `MFA_ENCRYPTION_KEY` — cifrado del secreto TOTP (distinta de `JWT_SECRET`; `openssl rand -hex 32`)
- `MONGO_URI` — host/esquema Mongo (Atlas o el contenedor local), **sin** credenciales en la URI
- `MONGO_USER` / `MONGO_PASSWORD` — el backend las inserta al conectar (en demo, la misma que `MONGO_INITDB_ROOT_PASSWORD`)
- `LOG_TO_FILE` — `false` en el contenedor (stdout); `true` solo si corrés el back en el host y querés `errors.log`
- `CORS_ORIGIN` — orígenes permitidos separados por coma (p. ej. `https://sicen.dominio.com`)
- `MONGO_INITDB_ROOT_PASSWORD` — contraseña root del contenedor `mongo` (perfil demo; Compose la exige aunque no actives el perfil)
- `GOOGLE_EMAIL` / `GOOGLE_PASS` — credenciales Nodemailer (opcional si no enviás mails)

**Claves de APIs externas (El Centinela):**
- `AIS_STREAM_API_KEY` — streaming AIS en vivo (https://aisstream.io)
- `SKYLIGHT_API_KEY` — detecciones satelitales IUU (https://api.skylight.earth)
- `GFW_API_TOKEN` — identidad de buques (https://globalfishingwatch.org/our-apis/)
- `VITE_CARTO_API_KEY` — basemaps CARTO sin watermark (El Centinela)

**Sentry (opcional):**
- `SENTRY_DSN` / `SENTRY_ENVIRONMENT` / `SENTRY_TRACES_SAMPLE_RATE` — runtime del contenedor `back`
- `VITE_SENTRY_DSN` / `VITE_SENTRY_ENVIRONMENT` / `VITE_SENTRY_TRACES_SAMPLE_RATE` — **build args** del stage Vite (hay que rebuildar la imagen si cambian)

**Simulador HC:**
- `HC_SIM_ENABLED=true` — habilitar el simulador de derrames
- `HC_SIM_URL=http://sim:8091` — URL interna del contenedor `sim`

El resto de variables (puertos, TTLs de cache, bboxes, etc.) tienen valores sensatos por defecto en el código; podés sobreescribirlas en `.env` según necesidad.

### Healthchecks

Ambas imágenes incluyen healthchecks nativos:
- **`back`**: verifica que Express responda en `/api/sessions/me` (endpoint público, 200 con `user: null` si no hay JWT).
- **`sim`**: verifica que FastAPI responda en `/docs` (ruta pública de la API).

Revisá el estado de salud con `docker compose ps` o `docker inspect <container>`.

### Auditoría de dependencias Python (SICEN-sim)

La imagen `sicen-sim` usa Python 3.11.11 con dependencias actualizadas. Para auditar vulnerabilidades conocidas en las dependencias instaladas, ejecutá:

```bash
docker compose run --rm --no-deps sim sh -c "pip install pip-audit && pip-audit"
```

Esto instala `pip-audit` temporalmente dentro del contenedor y escanea las librerías instaladas contra la base de datos OSV (Open Source Vulnerabilities). Al momento del último build, no se detectaron vulnerabilidades críticas en las dependencias pinneadas.

### Despliegue en producción

1. **Túnel Cloudflare** o proxy inverso (Nginx, Traefik) apuntando al puerto 3000 del host.
2. **Mongo Atlas** (`MONGO_URI` con esquema `mongodb+srv` y el host del cluster, más `MONGO_USER` / `MONGO_PASSWORD`; no pegues credenciales en la URI).
3. **Volumen persistente** para `SICEN-back/storage` (avatares, multas, PDFs de inspecciones, procedimientos de unidad).
4. **Reinicio automático** (`restart: unless-stopped` ya configurado en `docker-compose.yml`).
5. **Backups periódicos** de MongoDB y del volumen `storage/` (o del bucket S3 / compatible).

### Almacenamiento de evidencia (local o S3 / compatible)

Por defecto **`STORAGE_DRIVER=local`**: los archivos siguen en `SICEN-back/storage/` y se sirven autenticados por `GET /api/files/...` (sin AWS).

Con **`STORAGE_DRIVER=s3`** el back usa `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`:

- Bucket **privado**; subida proxied por la API; descarga con **URL firmada** (10–15 min) y registro en la cadena de custodia.
- Key del objeto: `propósito/userId/YYYY/MM/DD/uuid.ext` (nunca el nombre que manda el usuario). Mongo guarda solo metadatos (+ SHA-256).
- Cifrado: `S3_SERVER_SIDE_ENCRYPTION=AES256` (SSE-S3), `aws:kms` (+ `KMS_KEY_ID`) o `none` si el compatible no soporta SSE. `S3_SEND_CHECKSUM=false` si no hay `ChecksumSHA256`; el SHA-256 propio siempre se calcula.
- Endpoint propio: `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE=true`, `S3_REGION` (MinIO, Garage, etc.). Ver variables en `SICEN-back/.env.example`.
- Migración local→S3 (dry-run): `cd SICEN-back && npm run migrate:storage-s3` (`STORAGE_MIGRATE_APPLY=true` para escribir). No correr contra producción sin respaldo.
- Migración de procedimientos legacy `public/files/units` → storage (dry-run): `cd SICEN-back && npm run migrate:unit-files` (`UNIT_FILES_MIGRATE_APPLY=true` para copiar y registrar metadatos en Mongo). Idempotente por `migratedFrom`. En Docker demo: montar `./SICEN-back/storage:/app/storage:rw`, correr el script y reiniciar el back.
- Ejemplo autoalojado (credenciales falsas): `docker-compose.s3-example.yml` (aparte del compose principal). **Respaldo cifrado fuera del host** recomendado.

**El día del deploy (AWS o compatible), Joaquín debería:**

1. Crear un bucket privado (Block Public Access) y exigir TLS en la bucket policy.
2. Activar **Versioning** y, si aplica, **Object Lock** en modo *governance* (conserva versiones previas / anuladas).
3. Cifrado SSE-S3 o SSE-KMS; IAM mínimo: `s3:PutObject`, `GetObject`, `HeadObject`, `DeleteObject` (solo si hace falta) sobre ese bucket; sin claves en el repo.
4. Variables `STORAGE_DRIVER=s3`, `S3_BUCKET`, `S3_REGION`, credenciales vía rol IAM o env; con MinIO/Garage, `S3_ENDPOINT` + path-style.
5. Costo orientativo AWS S3 (orden de magnitud, región típica): almacenamiento ~USD 0,023/GB-mes + requests baratos a bajo volumen; un prefijo de evidencias de pocos GB suele quedar en **centavos a pocos dólares/mes**. Un MinIO/Garage en el mismo host suma sobre todo disco y ops, no tarifa de API.

Para el perfil demo (con `mongo` local), activá el servicio con `--profile demo`. En producción, comentá la línea `depends_on` en el servicio `back` si no usás el contenedor `mongo`.

### Paquete exportable de evidencia (causa / sumario)

Admin / superAdmin puede generar desde **Usuarios → Custodia** un ZIP firmado de un caso (`carFine` / `shipFine` / `personalFine` / `vesselInspection`):

- Contenido: `manifest.json`, `report.html` (metodología en español), archivos de evidencia, `custody/chain.json`, datos de origen fijados, `SHA256SUMS`, `SIGNATURE.json` (Ed25519) y `publickey.pem`.
- Firma: `node:crypto` Ed25519. Algoritmo y `EVIDENCE_PACKAGE_KEY_VERSION` por config; la clave privada solo por env (`EVIDENCE_PACKAGE_PRIVATE_KEY`, validada con Zod). **ML-DSA (FIPS 204) queda pendiente** hasta soporte mantenido en Node.
- Descarga autenticada (`GET /api/evidence-packages/:id/download`) o URL firmada S3 (10–15 min). Nunca link público permanente. La generación se registra en la cadena de custodia (`export`) y tiene rate limit.
- Verificación manual: `cd SICEN-back && npm run verify:evidence-package -- /ruta/paquete.zip` (o el botón «Verificar ZIP» en la UI). Debe fallar si se altera un byte.
- Deps nuevas justificadas: `archiver` (ZIP stream/compresión) y `zod` (validación de PEM/params de ruta). Skill: `evidence-package-pattern`.

## Desarrollo

### Una sola URL (API + SPA compilada)

1. Completá **`SICEN-back/.env.development`** (al menos MongoDB y, en serio, un `JWT_SECRET` propio aun en local).
2. Desde **`SICEN-back`**:

   ```bash
   npm run dev
   ```

   El script **`predev`** ejecuta el **build del cliente** y luego **nodemon** sobre `src/app.js`. Abrí **`http://localhost:<PORT>`** (p. ej. 3000): mismo origen para la SPA y **`/api/*`**.

### Front con recarga rápida (Vite)

En otra terminal, desde **`SICEN-front`**:

```bash
npm run dev
```

Abrí **`http://localhost:5173`**. El proxy de Vite reenvía **`/api`** a **`http://localhost:3000`**; el backend debe estar corriendo por separado (p. ej. `cd SICEN-back && npm run dev` **sin** depender del build previo del front, o con un build ya hecho según cómo prefieras trabajar).

### Cliente y JWT

El front guarda el access token en **`localStorage`** bajo la clave **`sicen_auth_token`** y envía **`Authorization: Bearer <token>`** en las peticiones a la API (`SICEN-front/src/api/client.js`). Cada login/signup/MFA emite un JWT con **`jti`** y registra una fila en la colección Mongo **`auth-sessions`**. Logout (`POST /api/sessions/logout`) revoca **solo** esa sesión; **`POST /api/sessions/logout-all`** incrementa `tokenVersion` y cierra todas. Cambio/reset de contraseña, suspensión de habilitación o baja de cuenta también invalidan todas las sesiones. Tras desplegar esta versión, los JWT viejos **sin `jti`** dejan de valer: hay que volver a iniciar sesión. Tras completar el manual, `completeUserTutorial()` actualiza el usuario en sesión vía `AuthContext.refresh()`.

### Rutas SPA relevantes (usuarios y perfil)

| Ruta | Acceso | Notas |
|------|--------|--------|
| `/home` | Autenticado | Inicio; especializaciones activas en tarjeta de perfil. |
| `/cambiar-clave`, `/actualizar-datos` | Autenticado | Siempre disponibles (sin tutorial). |
| `/manual-usuario` | Autenticado | Curso inicial; confirma `userTutorial`. |
| `/tutorial-requerido` | Autenticado | Aviso si se intenta entrar a módulos sin tutorial. |
| `/estado-rector-puertos`, `/mi-unidad`, `/base-buques`, `/base-gente-mar`, `/multas`, `/gestion-unidades`, `/usuarios`, `/herramientas` (+ subrutas) | Autenticado + **`userTutorial`** | Bloqueados en front y API hasta completar el manual. |
| `/mi-unidad/areas/movimientos-deportivos` | Autenticado + **`userTutorial`** | Hub DESPACHOS / ARRIBOS / DEMORADOS. |
| `/mi-unidad/areas/movimientos-deportivos/despachos` | Autenticado + **`userTutorial`** | Alta/confirmación/renovación/edición/baja; tablas pendientes y confirmados. |
| `/mi-unidad/areas/movimientos-deportivos/arribos` | Autenticado + **`userTutorial`** | En tránsito (confirmar arribo) + buques arribados. |
| `/mi-unidad/areas/movimientos-deportivos/demorados` | Autenticado + **`userTutorial`** | Pendientes (contacto patrón + cerrar caso) + historial resuelto. |
| `/mi-unidad/areas/movimientos-deportivos/arribados` | Autenticado + **`userTutorial`** | Redirect a `…/arribos` (legacy). |
| `/estado-rector-puertos/inspecciones` | Autenticado + **`userTutorial`** | Hub del módulo (menú + estadísticas del ejercicio activo, persistido en `localStorage`). |
| `/estado-rector-puertos/inspecciones/nueva` | Autenticado + **`userTutorial`** | "Registro de ingresos" — formulario simplificado (sólo arribo, sin diligencia). |
| `/estado-rector-puertos/inspecciones/modificar` | Autenticado + **`userTutorial`** | "Registro de inspecciones" — tres tablas (Mis inspecciones, Ingresos sin inspección, Todas las inspecciones del sistema) y modal `InspectionCompletionModal` para completar o editar diligencias. |
| `/estado-rector-puertos/inspecciones/anular` | **admin** / **superAdmin** + **`userTutorial`** | Búsqueda combinable (OMI/nombre + fecha de inspección) y anulación con motivo de inspecciones realizadas. |
| `/estado-rector-puertos/oserp` | Autenticado + **`userTutorial`** | Hub OSERP (Altas/Bajas y Códigos y reglamentos). |
| `/estado-rector-puertos/oserp/alta` | **admin** / **superAdmin** + **`userTutorial`** | Altas/bajas de la habilitación OSERP sobre usuarios. |
| `/estado-rector-puertos/oserp/codigos-reglamentos` | Autenticado + **`userTutorial`** | Documentación OSERP (convenios internacionales / reglamentación nacional). |
| `/estado-rector-puertos/oserp/asistente-deficiencias` | Autenticado + **`userTutorial`** | Placeholder del asistente de búsqueda de deficiencias. |
| `/base-gente-mar/eliminar` | **admin** / **superAdmin** + **`userTutorial`** | Búsqueda + ficha + `confirmDelete` para bajas definitivas de gente de mar. |
| `/multas/vehiculos`, `/multas/buques`, `/multas/personales` (+ subrutas `/nueva`, `/todas`, `/anular` y, para vehículos, `/modificar`) | Autenticado + **`userTutorial`** | Sub-hubs de multas por tipo de objetivo (vehículo, buque, persona). |
| `/solicitar-cuenta` | Público | Redirect a `/login` con el wizard de solicitud abierto. |
| `/centinela` | Autenticado + **`userTutorial`** | Mapa interactivo full-screen (inteligencia marítima, dossier multi-buque, herramientas dock/ventanas flotantes). |
| `/skipper/solicitar-despacho`, `/skipper/mi-documentacion`, `/skipper/mis-barcos` | Rol **`skipper`** + **`userTutorial`** | Flujos náuta: despacho, documentación vinculada, administración de embarcaciones. |
| `/usuarios/nuevo` | **admin** / **superAdmin** (+ tutorial) | Alta; admite `?prefill=` desde correo de solicitud. |
| `/usuarios/rechazar-solicitud` | **admin** / **superAdmin** (+ tutorial) | Confirma rechazo (`?token=`) y avisa al solicitante por email. |
| `/evidencia-digital` | **admin** / **superAdmin** | Menú Custodia, Datos de origen y manual UNODC (Anexo D). |
| `/evidencia-digital/custodia` | **admin** / **superAdmin** | Historial de custodia, verificación de cadena y **paquete de evidencia** (generar / descargar / verificar ZIP). |
| `/evidencia-digital/datos-origen` | **admin** / **superAdmin** | Consulta de AIS crudo / huecos / pin a caso. |
| `/usuarios` y subrutas | **admin** / **superAdmin** (+ tutorial) | Gestión y estadísticas de usuarios. |

## Producción / despliegue

Necesitás el repo con **`SICEN-front`** y **`SICEN-back`**, **`SICEN-back/.env.production`** con **`JWT_SECRET`** y el resto de secretos, y la carpeta **`SICEN-back/public/`** generada antes del arranque.

```bash
cd SICEN-back
npm install
cd ../SICEN-front && npm install && npm run build
cd ../SICEN-back
npm start
```

Equivalente: desde **`SICEN-back`**, `npm run build` (compila el cliente) y luego **`npm start`**.

El hosting debe servir el proceso Node que ya expone estáticos y la API, o adaptar proxy estático según tu plataforma.

## API (prefijo `/api`)

| Montaje | Contenido típico |
|---------|-------------------|
| **`/api/sessions`** | `GET /me` (JWT opcional), `POST /login`, `POST /signup`, `POST /logout` (solo sesión actual), `POST /logout-all` (todas las sesiones + `tokenVersion++`), MFA (`/mfa/enroll`, `/mfa/verify`, `/mfa/disable`). |
| **`/api/users`** | Usuarios, paginación, alta (incluye **`role`** en `createAndSendEmail` con reglas por rol — valores: `user` \| `skipper` \| `seaman` \| `agency` \| `admin` \| `superAdmin`; al crear se inicializan **`states`** por defecto y **`userTutorial: false`**), actualización (admite **`states`** en `PUT /updateUser/:id`, también vía `multipart` como JSON en campo `states`), borrado, formularios de contraseña y datos propios (**sin** `checkUserTutorial`). **`POST /newAccount`**: solicitud pública de cuenta (wizard del login; body con `accountType` y campos según tipo). **`POST /complete-user-tutorial`**: marca `userTutorial: true` para el usuario en sesión. Listado admin `GET /` incluye **`states`** para estadísticas. Respuestas de sesión (`login`, `GET /me`) exponen **`states`** normalizados y **`userTutorial`**. |
| **`/api/units`** | Unidades registradas: listado, alta/baja/modificación (roles admin), `GET` por sigla para datos de escudo, contacto y **`portsUnderJurisdiction`** (puertos en jurisdicción). Alta/PUT multipart aceptan `puertosJurisdiccion` (JSON array). **`GET /api/units/public`** es un endpoint **sin autenticación** que devuelve un set mínimo (sigla y nombre) para alimentar el desplegable de **«Solicitar cuenta»**. |
| **`/api/vessels`** | Buques: `POST /` alta inicial (JWT); **side effect:** si `vesselType === "Ultramar"` se crea automáticamente un placeholder en `vesselInspections` con `inspectionPerformed: false` (el alta del buque no se revierte si el placeholder falla, se registra `logger.warn`). `GET /paginated` listado paginado; `GET /by-type/:vesselType` picker (hasta 500); **`GET /by-type/:vesselType/search`** búsqueda parcial por `name` y/o `nationalRegistryNumber` (≥ 2 caracteres en al menos uno; `limit` default 15, máx. 30) — cliente `vesselsByTypeSearch`; `GET /by-business-id/:vesselId` detalle; `GET /by-business-id/:vesselId/for-edit` payload alineado al formulario de edición; `PUT /by-business-id/:vesselId` actualización; `DELETE /by-business-id/:vesselId` baja (**admin** / **superAdmin**, middleware `checkAdmin`); `POST /by-business-id/:vesselId/certificates` guardar certificado; `POST /by-business-id/:vesselId/extra-certificate-presets` agregar clave de preset «otro certificado» persistida en el documento del buque. **Administración náuta / staff:** **`GET/POST /deportivo/*`** (búsqueda para reclamar, `my-admin-status`, `request-admin` con prueba, cancelar, `unlink-vessel`); **`/admin-requests/*`** (aprobar/rechazar, documento de prueba, preview token); **`/by-business-id/:vesselId/administrators`** (listado, alta, baja). |
| **`/api/vesselInspections`** | Inspecciones de buques en puertos nacionales (JWT). **`POST /`** alta (acepta JSON o `multipart/form-data` con `inspectionPDF`, ≤ 1 MB); si ya existe un placeholder para el `vesselId`, lo **absorbe** en lugar de crear un documento nuevo. **`GET /paginated`** con filtros: `page`, `limit`, `vesselId`, `arrivalPort`, `inspectionPerformed`, `year`, `search` (OMI o nombre del buque, case-insensitive), `createdBy` (auditoría: quién cargó el registro), `inspectorEmail` (match contra el array `inspectors`), `mine` (lo resuelve a `inspectorEmail: req.user.email` — **no** a `createdBy`), `inspectionDate` (día exacto, `YYYY-MM-DD`; rango UTC), `includePlaceholders` (false por defecto). **`GET /:id`** detalle (populate del buque con name/flagState/portOfRegistry); **`PUT /:id`** actualización parcial (JSON o multipart; soporta `removeInspectionPDF: true` para borrar el PDF actual; al pasar de `inspectionPerformed: false → true` agrega `req.user.email` a `inspectors` si el cliente no envió el campo explícito); **`POST /:id/void`** (body `{ reason }`, **admin** / **superAdmin**) anula la inspección sin borrar el documento ni el PDF; `GET /paginated?voided=only|include` (solo **admin** / **superAdmin**) permite consultar las anuladas. **`GET /years`** años con inspecciones (excluye placeholders) para el `<select>` de ejercicio. **`GET /stats?year=<n>`** estadísticas del ejercicio: `totalArrivals`, `totalInspections`, `byPriority` (`p1` / `p2` / `noPriority` con `arrivals`, `inspections`, `deficient`, `deficientPct`), `byInspector` (sólo OSERP activos, atribuido **exclusivamente** al array `inspectors`; cada inspector listado en la diligencia suma `count` / `countP1` / `countP2` sin alterar el total general), `topPorts` (top 5 por cobertura P1: `p1Arrivals` / `p1Inspections` / `p1CoveragePct`), `topDeficiencies` (top 5 por código), `inspectionsWithDeficiencies`, `inspectionsClean`, `inspectionsWithIsm`, `totalDeficiencies`, `avgDeficienciesPerInspection`. La prioridad CIALA se normaliza a 1 ó 2 (acepta arábigos, romanos `I`/`II`, palabras `UNO`/`DOS` y prefijo `P`/`Prioridad`); cualquier otro texto cae en `noPriority`. PDFs: path web `/uploads/inspectionsERP/<inspectionId>.pdf` en BD; descarga autenticada **`GET /api/files/inspectionsERP/:filename`**. |
| **`/api/seafarers`** | Gente de mar (JWT): `GET /by-document` búsqueda por tipo y número de documento; `POST /` alta de persona; **`DELETE /:id`** (**admin** / **superAdmin**) baja del registro con su árbol asociado (títulos, licencias, cursos, sanciones, observaciones); títulos poseídos `POST /:id/titles`, `PATCH /:id/titles/:entryId`, `DELETE /:id/titles/:entryId`; licencias poseídas (catálogo `licences`) `POST /:id/held-licenses`, `PATCH /:id/held-licenses/:entryId`, `DELETE /:id/held-licenses/:entryId`; `POST /:id/licenses` ítem en bucket histórico (`recreational` / `comercial` / `special`); `POST /:id/courses`, `POST /:id/sanctions`, `POST /:id/observations`; `GET /metadata/courses` y `GET /metadata/sanctions` (listados paginados para la pantalla de metadatos). En `PATCH` de título o licencia poseídos, el flag opcional **`isRenewal`** (boolean) incrementa **`renewalsCount`** del subdocumento en el servidor. |
| **`/api/titles`** | Catálogo de títulos STCW (JWT): `GET /` listado, `POST /` alta, `PATCH /:id`, `DELETE /:id`. |
| **`/api/licences`** | Catálogo unificado de metadatos con campo **`kind`**: `title` \| `license` (JWT): `GET /` (filtros/listado según controlador), `POST /`, `PATCH /:id`, `DELETE /:id`. Las licencias en `heldLicenses` deben apuntar a entradas con `kind: license`. |
| **`/api/sportMovements`** | Movimientos deportivos entre prefecturas (JWT, `guarded`). Modelo `sportMovements.mongoose.js`. Unidades: `destinationUnit` (destino operativo) + `informedUnits[]` (prefecturas de tránsito; validadas contra `units`, únicas y distintas del destino). Estados: `standBy` \| `expired` \| `inTransit` \| `closed` \| `cancelled`. Skipper snapshot: documento, nombre, brevet, `phone`/`email`/`address`. Cierre destino: `closureOutcome` (`arrived` \| `maritimeIncident`), `closureNotes`, `closedAt`. Anulación origen: `cancellationReason`, `cancelledAt`. Campo **`delayedNotifiedAt`**: marca cuándo se materializaron las notificaciones de demora. **`tracking`**: tras confirmar salida, posiciones persistentes (`sportMovementPositions`), **`POST /:id/positions`**, **`GET /:id/positions`**, snapshot **`GET /tracking/active-map`**, SSE **`GET /tracking/stream`** (sin compresión en el proxy Vite). Rutas náuta: **`GET /skipper/status`**, **`POST /skipper/report-arrival`**, etc. (ver router). **`GET /availability/vessel/:vesselId`**: ¿el buque tiene movimiento abierto? (`{ available, msg?, openMovement? }`; se consulta al click de «Registrar movimiento» antes de abrir el modal). **`POST /`** / **`PUT /:id`**: rechazan si el buque o el patrón ya tienen un movimiento abierto (`standBy`/`expired`/`inTransit`). **`POST /`** alta (Deportivo, destino válido, brevet `UY_BD`, 24 h). **`GET /dispatches`**, **`/dispatches/confirmed`**, **`/arrivals`**, **`/delayed`** (destino o tránsito), **`/delayed/alert`**, **`/closed`** (query **`onlyDelayed=true`** → solo cierres con ETA ya vencida). **`POST /:id/confirm`**, **`POST /:id/renew`**, **`POST /:id/close`** (destino, cualquier `inTransit`; body `{ outcome, observations }`), **`POST /:id/cancel`** (origen, solo `inTransit`; body `{ reason }` → `cancelled`), **`DELETE /:id`** (origen, solo `standBy`/`expired`), **`GET /:id`**. Cliente: `checkSportMovementVesselAvailable`, `createSportMovement`, `openSportMovementTrackingStream`, `sportMovementTrackingActiveMap`, `skipperMovementStatus`, … |
| **`/api/notifications`** | Inbox del usuario autenticado (`guarded`). Colección `notifications` (1 doc por destinatario). **`GET /`** listado paginado (materializa demorados lazy). **`GET /unread-count`**. **`PATCH /:id/read`**. **`POST /read-all`**. Fan-out interno: `notifyAudience({ audienceType: "unit"\|"user", …, dedupeKey })`. |
| **`/api/unit-files`** | Procedimientos de unidad (DIV-I / DIV-II) en storage (`unitProcedimientos`), con metadatos en Mongo. **Subida y borrado** requieren **admin** o **superAdmin**; listado para usuarios con unidad registrada. Descarga autenticada: **`GET /api/files/unitProcedimientos/:filename`** (misma unidad). Las rutas estáticas `/files/units/...` responden 404. |
| **`/api/carFines`** | Multas vehiculares (JWT): `GET /` listado simple, `GET /findById/:id`, `GET /paginated` con filtros por número, fecha, artículo, monto, autor, estado, marca, modelo, matrícula, DNI/CI del titular, nombre del titular. **`POST /createAndRender`** acepta **multipart/form-data** con hasta **3** archivos `.jpg` (`uploadCarFineProves`), reserva el `fine_number` y renombra las pruebas a `<fine_number><N>.jpg`. **`PUT /update/:fine_number`** acepta multipart con `prove_slot_<N>_action` (`keep`/`replace`/`remove`) y archivos por slot; versiona pruebas previas. **`GET /findBy/number/void`** y **`POST /void/:fine_number`** (body `{ reason }`, solo **admin** / **superAdmin**) anulan sin borrar documento ni pruebas. Descarga autenticada: **`GET /api/files/carFineProves/:filename`**. |
| **`/api/shipFines`** | Multas de buques (JWT). Mismo conjunto de endpoints que `/api/carFines`: paginación con filtros por **OMI** y **`ship_reg_number`**, alta multipart con renombrado por `fine_number`, edición slot a slot y anulación vía `POST /void/:fine_number`. Descarga: **`/api/files/shipFineProves/...`**. |
| **`/api/personalFines`** | Multas personales (JWT). Mismos endpoints; el alta valida `person_ci` (6–9 dígitos), `person_sex` (`M`/`F`/`X`) y los campos obligatorios de identificación. Filtros de paginación por DNI, nombre, apellido, nacionalidad y sexo. Descarga: **`/api/files/personalFineProves/...`**. |
| **`/api/tokens`** | Recuperación de contraseña y flujos de token por email. `POST /recoverPassword` responde siempre igual (anti-enumeración); solo envía mail si el email existe. |
| **`/api/gfw`** | Proxy Global Fishing Watch autenticado (`guarded`): **`GET /status`**, **`POST /events`** (pesca / encounters / gaps), **`POST /insights`**. Token: `GFW_API_TOKEN` (CC BY-NC 4.0, uso no comercial). |
| **`/api/ais`** | Bridge AIS autenticado (`guarded`): **`GET /status`**, **`GET /stream`** (SSE snapshot/update/remove; desactivar compresión en producción para este path). Fuentes backend: AISStream + Skylight last-known + enriquecimiento identidad (Skylight/GFW). Env: `AIS_STREAM_API_KEY`, `AIS_BBOX`, etc. |
| **`/api/skylight`** | Proxy Skylight autenticado (`guarded`): **`GET /status`**, **`POST /events`**, **`POST /frames`**, **`POST /aois`**, **`POST /vessel-dossier`** (body: MMSI, fechas, **`imo`** opcional; mezcla rendezvous Skylight + STS FIU por buque), **`GET /image-chip?u=`** (proxy de chips satelitales allowlist). Key: `SKYLIGHT_API_KEY`. |
| **`/api/fiuIuu`** | Proxy FIU LAC IUU autenticado (`guarded`): **`GET /status`**, **`POST /events`** (`layerTypes`: `fishing`\|`dark`\|`sts`, `bbox` opcional). FeatureServers públicos ArcGIS (Windward vía FIU); sin key de terceros; cache `FIU_IUU_CACHE_TTL_MS`; no persiste en Mongo. La búsqueda STS por buque para el dossier es interna al servicio (no expone ruta aparte). |
| **`/api/hc`** | Simulación hidrocarburo (`guarded`): **`GET /status`**, **`POST /simulate`** (202 + jobId), **`GET /jobs/:id`**. Worker `SICEN-sim` (`HC_SIM_ENABLED`, `HC_SIM_URL`). |
| **`/api/sar`** | Deriva SAR (`guarded`): **`GET /status`**, **`POST /simulate`**, **`GET /jobs/:id`**. Mismo worker (`SAR_SIM_ENABLED`). |
| **`/api/maritimeBoundaries`** | Límites marítimos (`guarded`): **`GET /?layers=12nm,24nm,eez,rdp`** (GeoJSON cacheado; MarineRegions + jurisdicción exclusiva 2/7 MN Uruguay). |
| **`/api/wind`** | Proxy Open-Meteo viento (`POST /points`, `guarded`). Body `{ points, forecastHoursOffset }`. Cache `WIND_CACHE_TTL_MS`. |
| **`/api/currents`** | Proxy Open-Meteo Marine corrientes (`POST /points`, `guarded`). Cache `CURRENTS_CACHE_TTL_MS`. |
| **`/api/waves`** | Proxy Open-Meteo Marine olas (`POST /points`, `guarded`). Cache `WAVES_CACHE_TTL_MS`. |
| **`/api/bathymetry`** | Proxy profundidades GEBCO vía OpenTopoData (`POST /points`, `guarded`; hasta 128 pts). Cache `BATHYMETRY_CACHE_TTL_MS`. |
| **`/api/mapMarkers`** | Marcadores personales del Centinela (`GET/POST/PUT/DELETE`, `guarded`, por `userId`). |
| **`/api/mapZones`** | Zonas/polígonos personales del Centinela (`GET/POST/PUT/DELETE`, `guarded`, por `userId`). |
| **`/api/mapMeasurements`** | Mediciones guardadas (distancia/radio) del Centinela (`GET/POST/PUT/DELETE`, `guarded`, por `userId`; catálogo en `mapMeasurementCatalog.js`). |
| **`/api/seafarer-links`** | Vinculación cuenta usuario ↔ ficha **`seafarers`** (`guarded`). Náuta: **`GET /me/status`**, **`GET /me/profile`**, **`POST /me/request-link`** (multipart identidad), cancelar/desvincular. Staff: matching, link, aprobar/rechazar link y unlink, **`GET /seafarer/:id/pending-actions`**, documento de identidad y tokens de vista previa. Skill: `skipper-seafarer-link`. |
| **`/api/files`** | Descarga autenticada de archivos en storage (`GET /:type/:filename`, JWT + roles por tipo; `unitProcedimientos` exige misma unidad). Con `STORAGE_DRIVER=s3`, redirect a URL firmada (10–15 min). Sustituye el antiguo `express.static` público de `/uploads`. Skill: `authenticated-uploads`. |
| **`/api/custody`** | Cadena de custodia (**admin**): `GET /entity/:entityType/:entityId`, `GET /verify`. Skill: `custody-chain-pattern`. |
| **`/api/originData`** | Datos de origen (**admin**): `GET /ais`, `POST /pin`, `POST /unpin`, `GET /simulations/:jobId`. Skill: `origin-data-retention`. |
| **`/api/evidence-packages`** | Paquete ZIP firmado (**admin**, rate limit): `POST /:entityType/:entityId`, `GET /:packageId/download`, `GET /public-key`, `POST /verify`. Skill: `evidence-package-pattern`. |

Todas las rutas JSON; no hay vistas Handlebars montadas en `app.js` (código legacy puede existir en el árbol sin usarse).

## Emails (recuperación y cuentas)

Los enlaces de correo usan la URL pública derivada de **`PUBLIC_APP_URL`** o **`API_URL`**. La recuperación apunta a la ruta React de restablecimiento (p. ej. **`/restablecer?token=...&email=...`**). La API valida tokens según los endpoints documentados en el código de **`tokens`**. Las solicitudes de cuenta (`POST /api/users/newAccount`) envían correo interno con tipo de cuenta, datos del solicitante, justificación y un botón/enlace a **`/usuarios/nuevo?prefill=…`** para que un admin cree la cuenta con los datos precargados.

## Seguridad (resumen)

| Área | Política |
|------|----------|
| **Auth (JWT)** | Access token con `sub`, `tv` (`tokenVersion`) y `jti` (sesión). Guards comprueban `tv` y que el `jti` exista en `auth-sessions` y no esté revocado. `POST /logout` revoca solo el `jti` actual; `POST /logout-all` (JWT obligatorio) cierra todas e incrementa `tokenVersion`. |
| **Tutorial obligatorio** | Tras login, si `userTutorial !== true`, la API de módulos operativos responde **`403`** con código **`USER_TUTORIAL_REQUIRED`** (mensaje orienta a completar Manual usuario). Orden de middlewares en rutas protegidas: autenticación → rol (si aplica) → **`checkUserTutorial`**. |
| **Tokens de recuperación** | Endpoints públicos; conviene **rate limiting** en producción. |
| **Usuarios** | Operaciones sensibles requieren roles (**admin** / **superAdmin** / reglas por ruta). Roles de producto adicionales (`skipper`, `seaman`, `agency`) no otorgan por sí solos privilegios de panel. Datos de contraseña no se exponen en respuestas de perfil. |
| **Multas** | API y pantallas de multas (vehículos, buques, personales) disponibles; permisos según rol (**admin**, **contable**, etc.). Las multas no se borran: se anulan con motivo (ver «Integridad de la evidencia»). Las **pruebas** (`.jpg` ≤ 5 MB, hasta 3 por multa) viven fuera de `public/` (driver local o S3); en BD quedan paths `/uploads/<tipo>FineProves/...` y se sirven solo con JWT vía **`/api/files/...`**. Al reemplazar/retirar una prueba, la versión previa se archiva (`fine_proves_previous`). La **home** ya no muestra contador ni acceso rápido a «mis multas». |
| **Procedimientos en disco** | Solo **admin** / **superAdmin** pueden subir o eliminar archivos en las carpetas de procedimientos por división; el resto de roles solo consulta y descarga. |
| **Buques (baja)** | El `DELETE` en `/api/vessels/by-business-id/:vesselId` exige **admin** o **superAdmin**. En la SPA, `/base-buques/eliminar` usa `ProtectedRoute admin` y el menú de buques solo muestra la tarjeta **BORRAR BUQUE** a esos roles. |

Pendientes habituales en producción: **rate limiting** (login, recuperación, altas de cuenta), endurecer CORS, y desactivar **`POST /signup`** si no querés registro público.

## Implementaciones pendientes

Listado de trabajo abierto, **ordenado por prioridad** (lo más cercano a producción, primero). Las pantallas marcadas como "placeholder" ya tienen ruta, guard y la infraestructura backend que las habilita: lo que falta es la UI/lógica final.

### 1) OSERP — completar el módulo (`/estado-rector-puertos/oserp`)

Ya están en producción **ALTAS / BAJAS** (alta/baja de la habilitación OSERP con auditoría `lastModify`/`modifyBy` por habilitación) y **CÓDIGOS Y REGLAMENTOS** (documentación frontend). Falta sumar las vistas de gestión/seguimiento:

- Listado/panel de los OSERP activos con sus datos (consulta espejo de la que ya hace `getInspectionStats`).
- Mostrar habilitaciones, vencimientos de cursos OSERP y carga de trabajo (`countP1`/`countP2`/`count` por ejercicio desde `/api/vesselInspections/stats`).
- Vincular cada inspector con sus inspecciones realizadas (drill-down a `vesselInspections` filtrando por `inspectorEmail`).
- Reutilizar `InspectorBadge` / `InspectorsCell` y el flujo de modal `InspectionCompletionModal` cuando aplique.
- Mostrar en pantalla la auditoría por habilitación (`modifyBy` / `lastModify`) en el editor de usuarios y/o en el panel OSERP.

### 2) Inspecciones — refinamientos sobre el CRUD ya entregado

El CRUD completo de inspecciones (alta de ingreso, completar diligencia, modificar, eliminar, estadísticas, PDFs, badges con popover, filtros, flujo dos pasos) ya está en producción. Quedan refinamientos opcionales:

- **Drill-down desde estadísticas**: enlazar las filas/tarjetas del panel del menú (top puertos, top deficiencias, inspectores) a vistas de detalle filtradas (`vesselInspectionsPaginated` con `arrivalPort` o `inspectorEmail`).
- **Selección múltiple de inspectores**: el esquema (`inspectors: [String]`) y `getInspectionStats` ya soportan diligencias firmadas a varias manos. Falta exponer un combobox multi-select en el modal de completar/editar (`InspectorCombobox` con `excludedEmails`) y validar visualmente que el usuario logueado pueda agregarse / quitarse del grupo.
- **Exportar inspecciones**: PDF/Excel del listado por ejercicio o por inspector, para reportes externos.

### 3) El Centinela — mapa interactivo (`/centinela`)

Módulo principal del menú (`HomePage` → tile *El Centinela*). Carta náutica propia (no iframe) con capas conmutables.

**Ya entregado:**

- **Shell / UX:** mapa full-bleed sin `Layout`; estilo **liquid glass** (`.centinela-glass`). **Desktop:** barra de marca superior (logo PNN + «Centinela» / crédito JPC); FABs izquierda (Inicio, tema, Capas, zoom ± unido); panel Capas a la derecha de los FABs; **dock** inferior estilo macOS (`CentinelaMarineToolsBar`) para medio marino y herramientas; stack derecho **`.centinela-right-fab-stack`** alineado en altura con Capas (`--centinela-brand-stack-top` / `--centinela-right-chrome-top`). **Mobile:** drawer Capas/listas desde la derecha; marca de agua inferior. **PWA:** instalable vía `vite-plugin-pwa` (skill `sicen-pwa`). **Ayuda:** FAB `bi-book` → `CentinelaHelpModal` (contenido `centinela-manual-usuario.md`). **Z-index fijo:** chrome del mapa ≤1110; ventanas `--centinela-z-window` 5000 / focus 5010; popovers 5100; un solo foco compartido entre fichas de detalle y ventanas de herramientas.
- **Base cartográfica:** CARTO Voyager / `dark_all` según tema (`VITE_CARTO_API_KEY` opcional). Seamarks OpenSeaMap (`SeamarksLayer`). Grilla (`GraticuleLayer`). Click en mapa vacío → popup coords + env activo (`MapClickCoords`); coordenadas siempre **DMS** (`geo-dms-format`). Barra escala/cursor/atribuciones (`MapCursorScaleBar`, desktop).
- **Medio marino:** batimetría GEBCO (muestras aleatorias sobre agua, `POST /api/bathymetry/points`); viento / corrientes / olas (proxies Open-Meteo, partículas `leaflet-velocity`, máscara de agua en corrientes/olas); leyendas unificadas `CentinelaEnvLegendsPanel` + selector de pronóstico compartido.
- **Inteligencia marítima:** panel `CentinelaIntelLayersPanel` + catálogo `centinelaIntelLayers.js`. **AIS** (`/api/ais` SSE): AISStream en vivo + Skylight last-known + identidad **GFW** (`GFW_API_TOKEN`); flechas por rumbo; fuentes conmutables en UI. **Skylight** (`/api/skylight`): detecciones, dark, pesca, rendezvous; lista viewport; chips vía `GET /image-chip`. **FIU IUU LAC** (`/api/fiuIuu`): pesca / dark / STS sobre FeatureServers públicos; atribución Windward/FIU. **GFW eventos** (`/api/gfw`): pesca, encounters, gaps (CC BY-NC 4.0). **Posicionamiento SICEN:** capa de movimientos deportivos `inTransit` con tracking activo (snapshot + SSE desde `/api/sportMovements/tracking/*`).
- **Zonas y límites:** brevets A–D, polígonos operativos (`centinelaZones.js`), **límites marítimos** 12 MN / 24 MN / ZEE + J.E. 2/7 MN (`MaritimeBoundariesLayer`, `/api/maritimeBoundaries`).
- **Detalle y dossier:** `CentinelaDetailWindow` — varias fichas fijas arrastrables a la vez (AIS, Skylight, FIU, SICEN); reemplaza popups Leaflet en buques (skill `centinela-detail-window`). **Historial / predicción:** varios dossiers en paralelo (`vesselDossiers[]`, color de trazo); **un FAB reloj por buque** (`.centinela-dossier-fab`); paneles `SkylightVesselDossierPanel` con acordeones Track / STS / Skylight / Predicción; borde de acento en ficha AIS y panel. **`POST /api/skylight/vessel-dossier`** mezcla rendezvous Skylight + **STS FIU** por MMSI/OMI (`imo` opcional en body); contraparte STS correcta en UI; clic en STS del dossier abre ficha FIU. Buscador **`CentinelaVesselSearch`** (nombre, MMSI, OMI, indicativo o matrícula sobre lo cargado en el mapa y, para AIS, `GET /api/ais/search` aunque la capa esté apagada).
- **Herramientas personales (dock + ventanas flotantes):** medir distancia/radio (`MeasureDistanceLayer` + **`/api/mapMeasurements`** guardadas); ir al punto (DMS); marcadores (`/api/mapMarkers`); zonas (`/api/mapZones`); simulación **HC** (`HcSpillPanel`, `/api/hc`, worker `SICEN-sim`); deriva **SAR** (`SarDriftPanel`, `/api/sar`, Leeway/ADD). Desktop: `CentinelaFloatingToolWindow` (varias herramientas, minimizar, animación desde dock). Capas → Herramientas encienden pintura + FAB derecho; la UI de edición se abre desde el dock.
- **Etiquetas:** submenú en Capas (nombres AIS, marcadores, zonas, mediciones) independiente de si la capa está activa.
- Skills de referencia: `centinela-map-pattern`, `centinela-detail-window`, `geo-dms-format`, `sicen-pwa`.

**Pendiente / fase 2:**

- Más capas (catastro), tracks históricos globales, correlación MMSI ↔ colección `vessels`. **Receptor AIS local implementado** (ver `SICEN-ais-receiver/`): AIS-catcher (RTL-SDR) con envío UDP NMEA al backend; configuración opcional vía `AIS_NMEA_UDP_ENABLED`. AISHub como fuente adicional pendiente.
- Reactivar en UI pasadas satelitales Skylight (frames) y AOIs cuando haya datos en la cuenta.
- Refinamientos UX de HC/SAR (horizontes más largos para ADD, Stokes/olas activos, etc.).
- Detalle técnico vivo: skill `centinela-map-pattern`.

### 4) Manual usuario — contenido real del curso (`/manual-usuario`)

`ManualUsuarioPage.jsx` ya gestiona el flag `userTutorial` (botón "Confirmar curso completado" → `POST /api/users/complete-user-tutorial` → `AuthContext.refresh()`), pero el cuerpo del curso es texto provisional:

- Redactar el material de capacitación inicial (uso del menú, especializaciones, gestión de unidades, multas, gente de mar, inspecciones, herramientas externas).
- Decidir formato (texto + imágenes embebidas, video, PDF descargable, o combinación) y dónde se aloja (estático en `public/`, archivos por unidad bajo `unitFiles`, o servicio externo).
- Considerar un check de lectura mínimo (scroll/secciones leídas) antes de habilitar el botón de confirmación, para que `userTutorial: true` represente realmente la finalización.

### 5) Mi Unidad — divisiones y áreas con contenido propio

Las páginas `MiUnidadDivisionPage.jsx` (DIV-I / DIV-II) y `MiUnidadAreaPage.jsx` muestran "Contenido del área de interés — sección en desarrollo" y "Contenido de la división — sección en desarrollo". También ya funciona la subida/listado de **procedimientos** por división (`/api/unit-files`).

**Ya entregado — MOVIMIENTOS DEPORTIVOS** (`/mi-unidad/areas/movimientos-deportivos`):

- Hub con DESPACHOS / ARRIBOS / DEMORADOS.
- Despachos: búsqueda server-side de buque deportivo (≥ 2 caracteres, máx. 15), alta/edición, validez 24 h, confirmar/renovar/eliminar pendientes; eliminar confirmados con motivo; tablas pendientes y confirmados.
- Arribos: buques en tránsito con contacto del patrón y confirmar arribo temprano; tabla de buques arribados (Arribado/Siniestrado).
- Demorados: pendientes (destino o tránsito) con contacto del patrón; cierre solo desde destino; historial solo de casos que fueron demorados (`onlyDelayed`).
- Notificaciones persistentes de demora (campanita en `Layout`) en lugar del Swal periódico.
- **Seguimiento GPS** en tránsito: posiciones persistentes, alertas sin señal 5 min y ETA vencida, capa en El Centinela, emisor náuta (web) y documentación en `docs/seguimiento-gps-movimientos-deportivos.md`.
- API `/api/sportMovements` + `/api/notifications` + skills `sport-movements-pattern` / `sport-movement-tracking` / `notifications-pattern`.

**Ya entregado — Gestión de patrullas (EMPRE y unidades de línea):**

- EMPRE, en P3 → Control de fronteras → Gestión de patrullas: calendario mensual, alta de asignaciones y, por ahora, cambio de estado desde la tabla del día (info / modificar / eliminar). Al marcar Cumplida pide el formulario operativo (`fulfillment`).
- La unidad de línea carga número y detalle en División I → Frontera → Patrullas de frontera, y ve la planificación proyectada en **Planificación mensual** (calendario de su unidad, cierre de estado con el mismo modal).
- **El cambio de estado que todavía hace EMPRE es temporal.** El cierre operativo corresponde a la unidad responsable. Cuando se retire el permiso a EMPRE, esa unidad solo planifica.
- Skill: `mi-unidad-empre-menus`.

**Falta:**

- Contenido propio del resto de divisiones/áreas (Centro de Control, Secretaría, Puerto Capurro, Depto. Control Pesquero).
- Vincular áreas con procedimientos y reportes (novedades, partes de servicio).
- `GenteMarPlaceholderPage.jsx` / `SeafarerMetadataListBlock` para subsecciones futuras de gente de mar.

### 6) Multas — refuerzos y alineación con el resto del producto

El README ya advierte que las multas **siguen disponibles** y **se irán reforzando y alineando** en próximas entregas. Acciones identificadas:

- Unificar tarjetas/columnas/filtros entre los tres tipos (vehículos, buques, personales) en componentes verdaderamente compartidos (`FineCard`, `FineFiltersBar`) para que el mantenimiento sea de una sola pieza.
- Migrar los modales de cambio de estado y edición al patrón estándar (SweetAlert / componente compartido) en lugar de modales Bootstrap custom por tipo.
- Sumar reportes/exportaciones (PDF/Excel) por período, estado y autor.
- Revisar permisos finos (rol `contable` u otros) para diferenciar "puede ver", "puede cargar" y "puede cambiar estado".

### 7) Migrar listados existentes al skill `paginated-search-table-pattern`

El módulo de inspecciones (`ConsultInspectionsListPage`, `VoidInspectionPage`) consolidó el patrón de "input de búsqueda + tabla paginada + estado loading/error" en un skill (`paginated-search-table-pattern`). Listados anteriores como `AllShipsPage`, `AllUsersPage`, `AllShipFinesPage`, `AllCarFinesPage` y `AllPersonalFinesPage` funcionan pero divergen en detalles (copys de vacío, reset de página al cambiar filtros, manejo de cleanup, etc.). Conviene revisarlos para que cumplan estrictamente las reglas del skill y compartan el componente de paginación.

### 8) Producción — endurecimiento de seguridad y despliegue

Pendientes ya enumerados al cierre de **Seguridad (resumen)**, listados aquí con detalle:

- **Rate limiting** sobre `POST /api/users/sendNewAccEmail` / `createAndSendEmail` (login y recuperación ya tienen límite). Sugerencia: `express-rate-limit` con almacén Redis si hay más de una instancia.
- **Deshabilitar `POST /api/sessions/signup`** o protegerlo detrás de un feature flag si no se desea registro público (las altas operativas pasan por `/usuarios/nuevo`, que sí valida rol).
- Revisar **`.env.production`** para que `JWT_SECRET` rote periódicamente y `MONGO_URI`/`GOOGLE_PASS` provengan de un gestor de secretos.
- Logging estructurado en producción (`LOGGER_ENV=production`, `LOG_TO_FILE=false` en Docker → stdout para Loki / CloudWatch). En local se puede `LOG_TO_FILE=true` (`errors.log`).
- Backups programados de MongoDB y rotación de `SICEN-back/storage/` (pruebas de multas, PDFs de inspección, avatares, `unitProcedimientos/`) o del bucket S3 / compatible.

> Cuando se cierre cualquiera de estos puntos, mover la fila correspondiente a la tabla de **Cambios recientes documentados en código** y, si introduce un patrón reutilizable, registrar/actualizar el skill correspondiente bajo `.cursor/skills/` (regla `proactive-skill-creation.mdc`).

## Código y formato

- **Prettier** (raíz): `npm run format` / `npm run format:check`. Config: **`.prettierrc.cjs`**. Ignorados: **`.prettierignore`** (incluye `node_modules`, `SICEN-back/public`, locks, etc.).
- **`.gitignore`** en la raíz aplica al monorepo (entornos, logs, `dist`, etc.). **`SICEN-back/.gitignore`** incluye además **`public/`** (artefacto de build del front).

## Convenciones internas (Cursor skills y rules)

Para mantener consistencia entre módulos, el repo guarda guías reutilizables en **`.cursor/`** que el agente (y cualquier colaborador) debe consultar antes de implementar patrones similares.

### Rules (`.cursor/rules/`)

| Archivo | Alcance |
|---------|---------|
| `proactive-skill-creation.mdc` | Obliga a crear o actualizar un skill en `.cursor/skills/<nombre>/SKILL.md` cuando una implementación introduce un helper compartido, refactoriza varias pantallas a una estructura común, fija una convención de UI o define un contrato backend reutilizable. Antes de crear uno nuevo, revisar si encaja en un skill existente. |
| `user-facing-copy.mdc` | Todo texto visible en SICEN-front (labels, `form-text`, placeholders, mensajes de error, alertas, popovers/hints, legendas de menús) debe estar en español rioplatense centrado en lo que el usuario tiene que hacer. **Prohibido** exponer rutas del sistema (`/uploads/...`, `SICEN-back/storage/...`), nombres de campos del esquema (`vesselId`, `metadata.createdBy`), identificadores internos o herramientas técnicas (Multer, Mongoose, multipart). Los detalles técnicos van en JSDoc / comentarios / skills, nunca en el JSX. |

### Skills (`.cursor/skills/<nombre>/SKILL.md`)

| Skill | Cubre |
|-------|-------|
| `delete-flow-pattern` | Confirmación y feedback de eliminaciones vía `confirmDelete`, `notifyDeleteSuccess` y `notifyDeleteError` (`SICEN-front/src/utils/confirmDelete.js`). Reglas de copy, layout de botones, manejo de errores `{ ok, msg }` y listado de páginas que ya siguen el patrón (incluye `VoidInspectionPage`). |
| `evidence-integrity-pattern` | Huella SHA-256 de uploads de evidencia, anulación con motivo en lugar de borrado, fecha UTC de multas y backfill idempotente (`evidenceHash.js`, `voidRecord.js`, `VoidReasonModal`). |
| `custody-chain-pattern` | Cadena de custodia append-only (`CustodyAuditLog`, hash encadenado, `/evidencia-digital/custodia`). |
| `origin-data-retention` | AIS crudo, providers y simulaciones con TTL y fijación a causa. |
| `evidence-s3-storage` | Driver local/S3, URLs firmadas, SSE y migración dry-run. |
| `evidence-package-pattern` | ZIP exportable de evidencia (manifest, informe HTML, SHA256SUMS, firma Ed25519, verificación, UI en custodia). Doc: `docs/dominio-maritimo-y-evidencia-digital.md`. |
| `iframe-modal-pattern` | Sitios y sistemas externos siempre en pestaña nueva (`target="_blank"`). El logo JPC del footer y del login no es un enlace. |
| `inspection-active-year` | Ejercicio anual persistente en `localStorage` para Inspecciones más el resto del módulo: API de `inspectionExercise.js`, normalización de prioridades CIALA, convención **"Ingreso vs Inspección"**, dos pasos del flujo (registrar ingreso → completar diligencia), atribución de stats `byInspector` por el array `inspectors` (sin fallback a `createdBy`), filtros del endpoint paginado (`mine`, `inspectorEmail`, `inspectionDate`, `includePlaceholders`) y manejo de fechas en **UTC midnight**. |
| `backend-crud-module` | Patrón estándar para nuevos módulos CRUD del backend (Mongoose model → service → controller → router → cliente API). Convenciones: respuestas `{ ok, msg, ... }`, errores vía `httpError`/`handleError`, `metadata.createdBy/lastModifiedBy`, paginación con `mongoose-paginate-v2`, guards (`guarded` / `adminGuarded`). Ejemplo vivo: `vesselInspections`. |
| `paginated-search-table-pattern` | Pantalla con input de búsqueda + tabla paginada del backend + estado `loading` / `error`. Convenciones: `useEffect` con `cancelado = true` para evitar setStates tras desmontar, reset de página al cambiar el filtro, layout responsive, copys de vacío en español rioplatense. Ejemplos vivos: `AllShipsPage`, `AllUsersPage`, `AllShipFinesPage`, `ConsultInspectionsListPage` (tres tablas en una página) y `VoidInspectionPage` (no precarga datos, combina filtros opcionales). |
| `searchable-combobox-pattern` | Combobox accesible con buscador interno (input readonly + chevron + popover con búsqueda y lista filtrada). Reglas de teclado (`ArrowDown`/`ArrowUp`/`Enter`/`Escape`), foco al abrir, soporte claro/oscuro, hoja de estilos compartida `vessel-combobox.css`. Ejemplos vivos: `VesselUltramarCombobox`, `UserUnitSelect`, `InspectorCombobox` (filtra a OSERP activos y soporta `disabled` cuando "la inspección la realizó el usuario"). |
| `sport-movements-pattern` | Módulo movimientos deportivos (estados, DESPACHOS/ARRIBOS/DEMORADOS, formulario, unicidad abierta, notificaciones de demora vía `delayedNotifiedAt`). |
| `sport-movement-tracking` | Seguimiento GPS: posiciones, SSE, alertas 5 min / ETA vencida, emisor náuta, capa Posicionamiento SICEN. Doc: `docs/seguimiento-gps-movimientos-deportivos.md`. |
| `geo-dms-format` | Formato DMS obligatorio para lat/long en UI, popups, tablas y emails (`utils/geoDms.js` front/back). |
| `notifications-pattern` | Inbox `notifications`, `notifyAudience`, campanita `NotificationsBell`, dedupe y fan-out por unidad/usuario. |
| `popover-pattern` | Tooltips nativos → `data-sicen-popover` + `useDocumentSicenPopovers` (solo hover). No convertir props `title` ni iframes. |
| `centinela-map-pattern` | Mapa `/centinela` (Leaflet, inteligencia marítima AIS/Skylight/FIU/GFW, Posicionamiento SICEN, límites marítimos, batimetría, viento/corrientes/olas, brevets, mediciones, dock/ventanas flotantes, dossier multi-buque, HC, SAR). |
| `centinela-detail-window` | Ventanas fijas arrastrables de detalle (`CentinelaDetailWindow`, `mapDetails[]`, foco/dim, z-index 5000/5010). |
| `sicen-pwa` | Instalabilidad PWA (`VitePWA`, standalone, meta Apple). |
| `skipper-seafarer-link` | Vinculación náuta ↔ ficha gente de mar (`/api/seafarer-links`, MI DOCUMENTACIÓN). |
| `skipper-vessel-admin` | Mis barcos: solicitud de administración, prueba documental, staff en ficha. |
| `user-roles` | Roles de usuario (`user`/`skipper`/`seaman`/`agency`/`admin`/`superAdmin`): labels UI, enum BD, validaciones create/update y agregados. |
| `error-alert-scroll-pattern` | Alertas de error con scroll automático (`ErrorAlert` + `scrollErrorAlertIntoView`). |

Cuando el cambio introduce una nueva convención reutilizable, registrá el skill (o ampliá uno existente) antes de cerrar la tarea.

---

Desarrollado por JPC® — Prefectura Nacional Naval.
