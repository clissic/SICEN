import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";
import { downloadPresentacion } from "./presentacionDocx.js";
import "../styles/presentacion.css";

/**
 * Documento institucional para presentar SICEN. Lenguaje operativo, no técnico.
 */
export function PresentacionPage() {
  const articleRef = useRef(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  async function exportDocument() {
    setExporting(true);
    setExportError("");
    try {
      await downloadPresentacion(articleRef.current);
    } catch {
      setExportError("No se pudo exportar la presentación.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <Layout>
      <div className="container py-4">
        <article className="presentacion" ref={articleRef}>
          <div className="d-flex justify-content-end gap-2 presentacion__actions mb-3">
            <button
              type="button"
              className="btn btn-primary btn-sm presentacion__export"
              disabled={exporting}
              onClick={exportDocument}
            >
              <span className="material-symbols-outlined" aria-hidden>
                download
              </span>
              {exporting ? "Exportando…" : "Exportar"}
            </button>
            <Link className="btn btn-outline-secondary btn-sm" to="/home">
              Menú principal
            </Link>
            <Link className="btn btn-outline-secondary btn-sm" to="/centinela">
              Abrir El Centinela
            </Link>
          </div>
          {exportError ? <p className="text-danger small text-end">{exportError}</p> : null}

          <p className="presentacion__kicker">Prefectura Nacional Naval</p>
          <h1>SICEN — Sistema Centinela</h1>
          <p className="text-muted mb-3">
            Estado del sistema a diciembre de 2026. Documento para la
            presentación al Prefecto Nacional.
          </p>
          <p className="presentacion__lead">
            SICEN reúne en un solo lugar el trabajo diario de la Prefectura:
            el cuadro marítimo, el control de los despachos deportivos, el
            Estado Rector de Puertos, las multas, los buques, la gente de mar
            y la gestión de las unidades. No reemplaza la carta náutica ni el
            criterio del oficial. Le da a la institución una misma fuente de
            información, con aviso cuando un tránsito se corta o se demora, y
            con respaldo de lo actuado.
          </p>

          <nav className="presentacion__toc" aria-label="Contenido">
            <div className="fw-semibold mb-2">Contenido</div>
            <ol>
              <li>
                <a href="#que-tiene-hoy">Qué tiene desarrollado hoy</a>
              </li>
              <li>
                <a href="#centinela">El Centinela</a>
              </li>
              <li>
                <a href="#posicionamiento">Cómo funciona el posicionamiento SICEN</a>
              </li>
              <li>
                <a href="#despachos">Despachos deportivos, arribos y demoras</a>
              </li>
              <li>
                <a href="#respaldo">Dominio marítimo y evidencia digital</a>
              </li>
            </ol>
          </nav>

          <h2 id="que-tiene-hoy">1. Qué tiene desarrollado hoy</h2>
          <p>
            El menú principal ya está en uso. Cada bloque corresponde a una
            función concreta de la Prefectura.
          </p>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th scope="col">Área</th>
                  <th scope="col">Qué permite hacer</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">El Centinela</th>
                  <td>
                    Mapa operativo a pantalla completa: buques, detecciones,
                    medio marino, zonas y el posicionamiento propio de SICEN.
                    Se detalla en el apartado siguiente.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Estado Rector de Puertos</th>
                  <td>
                    Inspecciones de buques, códigos y reglamentos, y el
                    registro de oficiales supervisores e inspectores. Las
                    inspecciones no se borran: se anulan con motivo.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Mi Unidad</th>
                  <td>
                    El trabajo de cada prefectura según su sigla. Incluye
                    movimientos deportivos (despachos, arribos y demorados).
                    Para EMPRE, en Planes y Operaciones, el control de
                    fronteras: planificación de patrullas, consumo de
                    combustible y registro diario de lo cumplido. El registro
                    semanal y el mensual están previstos y todavía no cargados.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Buques</th>
                  <td>
                    Base de buques mercantes y deportivos, con certificados y
                    datos de identificación.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Gente de mar y nautas</th>
                  <td>
                    Registro de la gente de mar y de los nautas, incluido el
                    brevet deportivo que habilita a ser patrón de un despacho.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Multas</th>
                  <td>
                    Multas de buques, personales y de vehículos. Se anulan con
                    motivo, autor y fecha. No desaparecen del registro.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Unidades</th>
                  <td>
                    Catálogo de unidades de la Prefectura, con su gran mando.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Usuarios</th>
                  <td>
                    Altas, solicitudes de cuenta y, para administración, la
                    verificación en dos pasos.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Evidencia digital</th>
                  <td>
                    Área de administración: cadena de custodia, datos de origen
                    del mapa y el manual de la UNODC sobre dominio marítimo y
                    evidencia digital.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Nauta</th>
                  <td>
                    El patrón o el responsable del buque deportivo solicita el
                    despacho, informa el arribo y, con SICEN abierto durante
                    la navegación, transmite su posición.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Sistemas externos</th>
                  <td>
                    Accesos a mapas y meteorología de terceros, aparte del
                    cuadro que arma El Centinela.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h2 id="centinela">2. El Centinela</h2>
          <p>
            El Centinela es el mapa de vigilancia de SICEN. Sirve para ver, en
            la misma pantalla, qué buques hay en la zona, qué detectó el
            satélite, cómo está el mar y dónde están los deportivos que la
            Prefectura despachó. Las coordenadas se leen siempre en grados,
            minutos y segundos.
          </p>
          <p className="presentacion__note mb-0">
            Es apoyo a la decisión. No sustituye la carta náutica oficial ni
            una delimitación jurídica. Los límites marítimos que muestra son
            de referencia. Ver un buque en el mapa es vigilancia. Para que ese
            mismo dato pueda acompañar un sumario hay que fijarlo a un caso,
            como se explica en el apartado 5.
          </p>

          <h3>2.1. Capas y de dónde sale cada dato</h3>
          <p>
            El oficial enciende solo lo que está mirando. El orden del panel
            es el de uso habitual.
          </p>

          <h3>Posicionamiento SICEN</h3>
          <p>
            Es la capa propia de la Prefectura. Muestra los buques deportivos
            en tránsito que están informando su posición a SICEN. Al elegir
            uno se ven matrícula, patrón y contacto, origen, destino, hora
            estimada de arribo, estado de la comunicación y el recorrido. El
            desarrollo de este posicionamiento se apoya en la investigación
            del AN (CP) Nicolás Marega y del AN (CP) Ignacio La Cava. El
            funcionamiento completo está en el apartado 3.
          </p>

          <h3>Orientación del mapa</h3>
          <ul>
            <li>
              <strong>Coordenadas.</strong> Grilla para leer la posición.
            </li>
            <li>
              <strong>Señales náuticas.</strong> Boyas y luces de OpenSeaMap,
              sobre el mapa de base, para situarse sin salir de la pantalla.
            </li>
          </ul>

          <h3>Inteligencia marítima</h3>
          <p>
            Está ordenada por lo que el oficial necesita ver, no por el
            proveedor. Se pueden combinar.
          </p>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th scope="col">Qué se ve</th>
                  <th scope="col">De dónde sale</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Buques en vivo</th>
                  <td>
                    Red AIS internacional (AISStream). La cobertura libre no
                    es pareja: en Montevideo suele ser escasa. Cada buque se
                    dibuja como una flecha según su rumbo.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Última posición conocida</th>
                  <td>
                    Skylight. Refuerza el cuadro cuando el vivo no alcanza. No
                    es el mismo instante que el AIS en vivo.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Identidad del buque</th>
                  <td>
                    Nombre, número de identificación y distintivo de llamada.
                    Cuando hay dato, Global Fishing Watch completa el número
                    OMI a partir del AIS.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Detecciones satelitales</th>
                  <td>
                    Skylight: radar Sentinel-1, imagen óptica Sentinel-2,
                    Landsat 8/9 y luces nocturnas. Se puede filtrar para ver
                    solo blancos que no coinciden con un AIS.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Pesca</th>
                  <td>
                    Actividad de pesca de Skylight, pesca de alto riesgo según
                    el análisis FIU para América Latina, y pesca aparente de
                    Global Fishing Watch. Esta última es de uso no comercial.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Encuentros entre buques</th>
                  <td>
                    Posible transbordo o aproximación: ambos con AIS, uno sin
                    AIS, encuentros de alto riesgo (FIU) y encuentros de
                    Global Fishing Watch.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Apagones de AIS</th>
                  <td>
                    Períodos en los que un buque deja de emitir, según FIU y
                    según Global Fishing Watch. No es lo mismo que el filtro
                    de detecciones sin AIS.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Si el mismo buque aparece en el AIS y en un evento satelital, El
            Centinela lo marca como cruce de fuentes. Desde el detalle de un
            buque se abre su historial y, cuando hay datos, una estimación de
            hacia dónde puede seguir.
          </p>

          <h3>Zonas</h3>
          <ul>
            <li>
              Zonas operativas de fondeo, espera, alijo y transferencia de
              hidrocarburos.
            </li>
            <li>
              Áreas de brevets deportivos, categorías A a D, con la referencia
              de puerto en la categoría C.
            </li>
            <li>
              Límites de referencia: mar territorial (12 millas), zona
              contigua (24), zona económica exclusiva (200), Río de la Plata y
              la franja de la categoría B. Fuente MarineRegions. No son la
              carta oficial.
            </li>
          </ul>

          <h3>Medio marino</h3>
          <p>
            Profundidad (GEBCO), viento, corrientes y olas (pronóstico
            Open-Meteo: ahora, a 3, 6, 12 y 24 horas). Un clic en el mapa
            muestra la coordenada y, si la capa está encendida, el valor en
            ese punto. La corriente se lee hacia dónde va, no desde dónde
            viene.
          </p>

          <h3>Herramientas del oficial</h3>
          <ul>
            <li>Ir a un punto cargando la coordenada.</li>
            <li>Marcadores, zonas y mediciones personales (millas o kilómetros).</li>
            <li>Buscar un buque por nombre, número AIS, OMI, distintivo o matrícula.</li>
            <li>
              <strong>Simulación de derrame.</strong> A partir de un punto, un
              tipo de hidrocarburo, un volumen y un horizonte de 6, 12 o 24
              horas, estima hacia dónde puede ir la mancha con el pronóstico
              de viento, corriente y ola. Es un escenario de apoyo, no un
              modelo oficial de respuesta.
            </li>
            <li>
              <strong>Simulación de deriva para búsqueda.</strong> A partir de
              la última posición, el tipo de objeto (persona, balsa, embarcación)
              y un radio de incertidumbre, muestra una nube de posiciones
              posibles hasta 48 horas. No es una ubicación cierta ni reemplaza
              el procedimiento de búsqueda y rescate.
            </li>
          </ul>

          <h3>2.2. Implementado y hoy sin uso</h3>
          <ul>
            <li>
              <strong>Receptor AIS propio.</strong> El mapa ya puede mostrar
              los blancos de una antena local de la Prefectura. En este
              entorno esa recepción está apagada: no hay antena en servicio.
              Mientras tanto el cuadro se arma con el AIS internacional y con
              la última posición de Skylight.
            </li>
            <li>
              <strong>Aviso de silencio a los 3 minutos.</strong> Existió en
              una versión anterior del seguimiento deportivo. Quedó reemplazado
              por el aviso cada 5 minutos, que es el que está vigente.
            </li>
          </ul>

          <h3>2.3. Mejoras posibles</h3>
          <ul>
            <li>
              Una aplicación del nauta para el teléfono, que siga enviando la
              posición con la pantalla apagada. El sistema ya está preparado
              para recibirla. Hoy, si se cierra SICEN, la posición deja de
              llegar. Es la mejora de mayor efecto operativo.
            </li>
            <li>
              Avisar al nauta cuando su seguimiento se corta. Ese aviso todavía
              no existe.
            </li>
            <li>
              Poner en servicio el receptor AIS propio cuando la antena esté
              instalada. No exige rehacer el mapa.
            </li>
            <li>
              Completar, en el control de fronteras de EMPRE, el registro
              semanal y el mensual de patrullas. El diario y el de combustible
              ya funcionan.
            </li>
            <li>
              Seguir tratando las simulaciones como apoyo. Se pueden afinar,
              pero no deben presentarse como ubicación cierta ni como pericia
              del producto derramado.
            </li>
          </ul>

          <h2 id="posicionamiento">3. Cómo funciona el posicionamiento SICEN</h2>
          <p>
            El posicionamiento SICEN no es el AIS del buque mercante. Es el
            seguimiento de un despacho deportivo: la Prefectura confirma la
            salida y el nauta, con SICEN abierto, va informando dónde está.
            La capa está encendida al entrar a El Centinela.
          </p>
          <ol className="presentacion__steps">
            <li>
              <strong>Se registra el despacho.</strong>
              Lo carga la prefectura de origen o lo solicita el nauta. Queda
              pendiente de confirmación. El buque tiene que ser deportivo y el
              patrón tiene que tener brevet.
            </li>
            <li>
              <strong>La prefectura de origen confirma la salida.</strong>
              Tiene 24 horas para hacerlo. Al confirmar, el seguimiento se
              enciende y las prefecturas de origen, destino y las informadas
              en el tránsito reciben el aviso de que el GPS quedó activo.
            </li>
            <li>
              <strong>El nauta transmite la posición.</strong>
              Cualquier nauta vinculado a ese buque puede emitirla, no solo el
              patrón. SICEN tiene que estar abierto. El teléfono o la
              computadora envían un punto aproximadamente cada 60 segundos.
              Si se corta internet un momento y la página sigue abierta, los
              puntos se guardan y se envían al recuperar la conexión.
            </li>
            <li>
              <strong>La Prefectura lo ve en el mapa.</strong>
              El Centinela muestra el buque, el trazo reciente, el origen, el
              destino, la hora estimada de arribo, el contacto del patrón y si
              la comunicación está normal o en silencio. La misma información
              está en Arribos y en Demorados.
            </li>
            <li>
              <strong>El sistema vigila solo.</strong>
              Cada 60 segundos revisa los tránsitos activos. Si pasa más de 5
              minutos sin una posición nueva, avisa. El aviso se repite cada 5
              minutos más (a los 10, a los 15, y así) hasta que vuelve a llegar
              un punto. Si se vence la hora estimada de arribo y nadie cerró el
              caso, avisa una sola vez.
            </li>
            <li>
              <strong>El seguimiento se apaga con un cierre formal.</strong>
              Cuando el patrón informa el arribo, cuando la prefectura de
              destino cierra el caso, o cuando la de origen anula la salida con
              un motivo. A partir de ahí ya no se aceptan posiciones de ese
              viaje. El historial de puntos queda guardado.
            </li>
          </ol>
          <p className="presentacion__note">
            Limitación actual, y hay que decirla en la presentación: con el
            navegador cerrado o el teléfono en el bolsillo, la posición no
            sigue llegando. La recomendación de hoy es que el nauta mantenga
            SICEN abierto durante el tránsito. La aplicación móvil es el paso
            siguiente, no una función ya entregada.
          </p>

          <h2 id="despachos">4. Despachos deportivos, arribos y demoras</h2>
          <p>
            El despacho deportivo es el permiso de salida entre prefecturas.
            Tiene un origen, un destino, una hora estimada de arribo y, si
            hace falta, otras prefecturas a informar durante el tránsito. Un
            buque o un patrón no pueden tener dos viajes abiertos al mismo
            tiempo.
          </p>

          <h3>Estados</h3>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th scope="col">Situación</th>
                  <th scope="col">Dónde se ve</th>
                  <th scope="col">Qué puede hacer la Prefectura</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Pendiente</th>
                  <td>Despachos, en la prefectura de origen</td>
                  <td>
                    Confirmar, modificar o eliminar. Si lo pidió el nauta,
                    figura como tal. Vale 24 horas.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Vencido</th>
                  <td>Despachos</td>
                  <td>
                    No se confirmó a tiempo. Se puede renovar. Renovar vuelve a
                    abrir la ventana de 24 horas.
                  </td>
                </tr>
                <tr>
                  <th scope="row">En tránsito, dentro del horario</th>
                  <td>Arribos</td>
                  <td>
                    Ver el seguimiento y el contacto del patrón. La prefectura
                    de destino puede confirmar el arribo. El patrón también
                    puede informarlo desde su menú.
                  </td>
                </tr>
                <tr>
                  <th scope="row">En tránsito, con la hora ya vencida</th>
                  <td>Demorados</td>
                  <td>
                    La prefectura de destino cierra el caso: arribado o
                    siniestrado, con una observación. Origen y las prefecturas
                    de tránsito lo ven, pero no lo cierran.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Cerrado a tiempo</th>
                  <td>Tabla de buques arribados, dentro de Arribos</td>
                  <td>Queda el resultado: arribado o siniestrado.</td>
                </tr>
                <tr>
                  <th scope="row">Cerrado después de demorarse</th>
                  <td>Historial de demorados resueltos</td>
                  <td>
                    No se mezcla con los que arribaron dentro del horario.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Anulado</th>
                  <td>Sale de las listas activas</td>
                  <td>
                    Solo la prefectura de origen, con un motivo obligatorio.
                    Libera el buque y el patrón para otro despacho.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3>Alertas y tiempos</h3>
          <p>
            Los avisos del viaje llegan a la prefectura de origen, a la de
            destino y a las que fueron informadas para el tránsito. Aparecen
            en la campana de notificaciones del sistema. El silencio de GPS,
            además, se manda por correo a los contactos de esas unidades.
          </p>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th scope="col">Aviso</th>
                  <th scope="col">Cuándo</th>
                  <th scope="col">Cuántas veces</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Despacho por vencer</th>
                  <td>
                    La solicitud pendiente tiene 24 horas. Pasado ese plazo
                    queda vencida hasta que se renueve.
                  </td>
                  <td>El cambio de estado es automático al consultar la lista.</td>
                </tr>
                <tr>
                  <th scope="row">Seguimiento encendido</th>
                  <td>En el momento en que origen confirma la salida.</td>
                  <td>Una vez.</td>
                </tr>
                <tr>
                  <th scope="row">Posición</th>
                  <td>
                    Mientras SICEN está abierto en el tránsito, cerca de un
                    punto por minuto.
                  </td>
                  <td>Continuo, hasta el cierre.</td>
                </tr>
                <tr>
                  <th scope="row">Sin señal</th>
                  <td>
                    Más de 5 minutos sin una posición nueva. El control corre
                    cada 60 segundos.
                  </td>
                  <td>
                    Se repite cada 5 minutos más, hasta que vuelve un punto.
                    Ahí el conteo empieza de cero.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Hora de arribo vencida</th>
                  <td>
                    Pasó la hora estimada y el caso sigue abierto. El buque
                    pasa a Demorados.
                  </td>
                  <td>Una sola vez por viaje.</td>
                </tr>
                <tr>
                  <th scope="row">Arribo informado por el patrón</th>
                  <td>El patrón del viaje marca que llegó.</td>
                  <td>
                    Una vez. Se avisa por correo a Marina Mercante del destino
                    y de las prefecturas de tránsito, y se apaga el GPS.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            En Arribos y en Demorados el oficial ve si la comunicación está
            normal, si hay silencio de GPS o si la hora ya venció, y puede
            abrir el recorrido y el contacto del patrón sin salir de la lista.
          </p>

          <h2 id="respaldo">5. Dominio marítimo y evidencia digital</h2>
          <p>
            Esta parte sigue el manual de la Oficina de las Naciones Unidas
            contra la Droga y el Delito (UNODC), Anexo D de 2026:{" "}
            <em>
              Maritime Domain Awareness and Digital Evidence
            </em>
            . El manual distingue dos usos del mismo dato que llega desde el
            mar. SICEN cubre los dos.
          </p>

          <h3>5.1. Saber a distancia</h3>
          <p>
            El primer uso es operativo. Sirve para ver qué ocurre y, si hace
            falta, despachar un medio. En esta etapa el dato no se ofrece como
            prueba de una infracción.
          </p>
          <p>En SICEN ese papel lo cumplen:</p>
          <ul>
            <li>El Centinela: AIS, satélite, pesca, encuentros y apagones.</li>
            <li>El contexto del mapa: límites de referencia, profundidad, viento, corrientes y olas.</li>
            <li>La planificación de patrullas de frontera.</li>
            <li>El posicionamiento SICEN de los despachos deportivos.</li>
          </ul>

          <h3>5.2. Probar a distancia</h3>
          <p>
            El segundo uso toma el mismo tipo de dato y lo prepara para un
            sumario o una causa: demostrar dónde estaba un buque, durante
            cuánto tiempo, y si el patrón de conducta es compatible con lo que
            se investiga. El manual exige, para ese paso, que el material sea
            íntegro, confiable y atribuible, y que se pueda explicar quién lo
            tuvo.
          </p>
          <p>
            El manual ilustra esa práctica con dos casos administrativos
            argentinos de 2025 y 2026 (Bao Feng y Xinrun 579): vigilancia
            remota, análisis de conducta y, en uno de ellos, imagen de radar,
            que sustentaron una sanción sin haber abordado el buque. SICEN no
            reproduce esos expedientes. Deja armado el camino técnico para que
            la Prefectura pueda sostener un relato equivalente cuando un caso
            local lo requiera.
          </p>
          <p>Ese camino, ya implementado, tiene cuatro pasos:</p>
          <ol>
            <li>
              Guardar el dato de origen tal como llegó, con su huella digital.
            </li>
            <li>
              Fijarlo a un caso, para que el plazo de conservación no lo borre.
            </li>
            <li>
              Registrar cada acceso y cada cambio en una cadena de custodia que
              no se reescribe.
            </li>
            <li>
              Exportar un paquete firmado, listo para acompañar la actuación.
            </li>
          </ol>
          <p>
            Lo hace un administrador, desde Evidencia digital. El oficial que mira el
            mapa no cambia la categoría del dato solo por verlo.
          </p>

          <h3>5.3. Qué es la huella SHA-256</h3>
          <p>
            <strong>SHA-256 (Secure Hash Algorithm 256-bit)</strong> es un
            algoritmo criptográfico que transforma cualquier conjunto de datos
            en una cadena de texto de longitud fija de{" "}
            <strong>256 bits (64 caracteres hexadecimales)</strong>.
          </p>
          <p>
            Su función principal es generar una huella digital única de la
            información para verificar su integridad. En SICEN esa huella se
            calcula sobre cada prueba, cada dato de origen y el paquete que se
            exporta.
          </p>

          <h4>Cómo funciona</h4>
          <p>Por ejemplo, si introducís el texto:</p>
          <p>
            <strong>Texto original.</strong> Hola mundo
          </p>
          <p>
            <strong>Resultado SHA-256</strong> (codificación UTF-8, 64
            caracteres hexadecimales):
          </p>
          <pre>
            <code>
              ca8f60b2cc7f05837d98b208b57fb6481553fc5f1219d59618fd025002a66f5c
            </code>
          </pre>
          <p>
            El resultado completo depende exactamente del texto y de su
            codificación. El mismo texto en otra codificación produce otra
            huella.
          </p>
          <p>Sus características principales:</p>
          <ol>
            <li>
              <strong>Longitud fija:</strong> siempre genera 256 bits,
              independientemente del tamaño del archivo original.
            </li>
            <li>
              <strong>Unidireccional:</strong> no podés recuperar el contenido
              original a partir del hash.
            </li>
            <li>
              <strong>Determinístico:</strong> el mismo contenido siempre
              genera el mismo hash.
            </li>
            <li>
              <strong>Alta sensibilidad:</strong> modificar un solo carácter
              produce un resultado completamente diferente.
            </li>
            <li>
              <strong>Resistencia a colisiones:</strong> es extremadamente
              difícil encontrar dos contenidos diferentes que produzcan el
              mismo hash.
            </li>
          </ol>

          <h4>Para qué se utiliza</h4>
          <ul>
            <li>
              <strong>Seguridad:</strong> almacenamiento y verificación de
              contraseñas (aunque para contraseñas se recomienda Argon2id,
              bcrypt o scrypt).
            </li>
            <li>
              <strong>Archivos:</strong> comprobar que un archivo no fue
              modificado.
            </li>
            <li>
              <strong>Firmas digitales:</strong> verificar la autenticidad e
              integridad de documentos.
            </li>
            <li>
              <strong>Blockchain:</strong> vincular bloques y verificar
              transacciones.
            </li>
            <li>
              <strong>Software:</strong> comprobar que un instalador descargado
              es legítimo e íntegro.
            </li>
          </ul>

          <h4>Ejemplo práctico</h4>
          <p>En Linux podés calcular el SHA-256 de cualquier archivo:</p>
          <pre>
            <code>sha256sum archivo.pdf</code>
          </pre>
          <p>
            Obtendrás una huella digital que podés comparar con la publicada
            por el emisor.
          </p>
          <p>
            <strong>Una distinción importante:</strong> SHA-256 no cifra
            información. El cifrado permite recuperar el contenido mediante una
            clave. SHA-256 solamente genera una huella digital que no permite
            reconstruir el original.
          </p>

          <h3>5.4. Integridad de los archivos</h3>
          <ul>
            <li>
              Cada prueba de una multa y cada PDF de una inspección recibe, al
              subirse, una huella SHA-256. El servidor mide el tipo y el tamaño
              del archivo. No se confía en lo que declara el navegador.
            </li>
            <li>
              Si se reemplaza una prueba, la versión anterior se archiva con su
              huella. No se tira.
            </li>
            <li>
              Una multa o una inspección no se borra para hacerla desaparecer.
              Se anula, con motivo, quién lo hizo y la fecha en hora universal.
              El número de la multa no se reutiliza. Un registro anulado no se
              puede seguir editando.
            </li>
            <li>
              Los archivos anteriores a este mecanismo se pueden marcar después.
              Esa marca indica que la huella se calculó más tarde y que no se
              reconstruye quién los subió originalmente.
            </li>
          </ul>
          <p>
            Las patrullas y las cuentas de usuario no son evidencia de una
            causa. Siguen con su propia gestión.
          </p>

          <h3>5.5. Cadena de custodia</h3>
          <p>
            Cada consulta, descarga, alta, edición, reemplazo, anulación,
            fijación a un caso y exportación deja un asiento. El asiento dice
            quién fue, con qué rol, a qué hora, desde qué acceso, y la huella
            del material antes y después cuando corresponde. Cada asiento
            enlaza con el anterior. No hay forma, desde el sistema, de corregir
            o borrar esa historia.
          </p>
          <p>
            La consulta está en Evidencia digital, Cadena de custodia, y solo la ve la
            administración. Desde ahí se puede comprobar si la cadena sigue
            intacta y si los archivos en disco coinciden con la huella
            registrada.
          </p>

          <h3>5.6. Datos de origen</h3>
          <p>
            La prueba se apoya en lo que llegó, no solo en el dibujo del mapa.
            SICEN conserva, con huella propia:
          </p>
          <ul>
            <li>Los mensajes AIS crudos, del vivo internacional y del receptor propio cuando esté en servicio.</li>
            <li>Los huecos de señal de un mismo buque.</li>
            <li>Las respuestas crudas de Skylight y de Global Fishing Watch.</li>
            <li>Cada corrida de simulación de derrame o de deriva, con la versión del cálculo que la produjo.</li>
          </ul>
          <p>
            Si nadie fija ese material a un caso, se elimina por antigüedad:
            el AIS a los 7 días, las respuestas de las fuentes a los 30 y las
            simulaciones a los 90. Fijarlo quita ese vencimiento y deja el acto
            asentado en la custodia. La búsqueda y la fijación están en
            Evidencia digital, Datos de origen, por número AIS y por ventana de tiempo.
          </p>
          <p>
            Si en un momento la base no puede guardar, el mapa sigue
            funcionando. Ese instante queda como dato operativo y puede no
            haber quedado persistido.
          </p>

          <h3>5.7. Dónde se guardan los archivos</h3>
          <p>
            Hoy el archivo queda en el servidor de SICEN. El sistema también
            puede guardarlo en un depósito privado, cifrado, con un enlace de
            descarga que vence en minutos. No hay enlace público permanente.
            Las versiones anteriores y las anuladas se conservan. Activar el
            bloqueo del depósito, para que ni siquiera un administrador del
            almacenamiento las borre, es una decisión del día en que se ponga
            en producción ese depósito.
          </p>

          <h3>5.8. El paquete para el sumario</h3>
          <p>
            Desde Cadena de custodia, sobre una multa de buque, una multa personal, una
            multa de vehículo o una inspección, se genera un paquete. Incluye
            el resumen del caso, un informe legible con la metodología, la
            cadena de custodia, los datos de origen que fueron fijados al
            buque, las pruebas actuales y las versiones anteriores, la lista de
            huellas de todo el contenido y una firma digital (Ed25519) sobre
            esa lista, con la clave pública para comprobarla.
          </p>
          <p>
            Quien reciba el paquete puede verificarlo desde el mismo menú, o
            recomputar las huellas a mano. Si se altera un solo byte, la
            verificación falla. La descarga no queda publicada: hace falta
            estar autorizado, y el enlace temporal vence.
          </p>
          <p>
            Para generar el paquete tiene que estar configurada la clave de
            firma de la institución. Una firma de estándar más nuevo (ML-DSA)
            todavía no está incorporada. La que se usa hoy es la firma Ed25519.
          </p>

          <h3>5.9. Cómo se prepara un caso</h3>
          <ol className="presentacion__steps">
            <li>
              <strong>Identificar el buque en El Centinela.</strong>
              Número AIS y, si existe, número OMI.
            </li>
            <li>
              <strong>Revisar el dato de origen.</strong>
              En Datos de origen, la ventana de tiempo del hecho, las huellas y
              los huecos de señal.
            </li>
            <li>
              <strong>Fijar lo que importa.</strong>
              Eso lo saca del plazo de borrado y lo anota en la custodia.
            </li>
            <li>
              <strong>Confirmar la actuación.</strong>
              La multa o la inspección del caso ya tiene que tener sus archivos
              con huella.
            </li>
            <li>
              <strong>Generar y verificar el paquete.</strong>
              En Cadena de custodia. Antes de entregarlo, comprobar que la firma y las
              huellas cierran.
            </li>
          </ol>

          <h3>5.10. Qué se puede declarar, y dónde termina el sistema</h3>
          <div className="table-responsive">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th scope="col">Quién habla</th>
                  <th scope="col">Qué puede decir con lo que SICEN guarda</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Quien operó el sistema</th>
                  <td>
                    Qué buque se observó, en qué ventana, con qué capas, que
                    los datos crudos se fijaron al caso y que el paquete se
                    generó y se verificó.
                  </td>
                </tr>
                <tr>
                  <th scope="row">Quien explique el sistema</th>
                  <td>
                    Cómo se calcula la huella, cómo se encadena la custodia,
                    qué protege la firma del paquete, dónde estaba guardado el
                    archivo y qué versión del simulador produjo una corrida.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>El sistema documenta integridad y trazabilidad. El límite es este:</p>
          <ul>
            <li>
              La admisibilidad la decide el órgano competente. SICEN no la
              garantiza.
            </li>
            <li>
              Una simulación de derrame o de deriva es una estimación. Hay que
              declararla así. No es una observación.
            </li>
            <li>
              La ciencia de Skylight, Global Fishing Watch o FIU es de esos
              proveedores. SICEN conserva lo que ellos entregaron y quién de la
              Prefectura lo tocó.
            </li>
            <li>
              Guardar el número AIS o el OMI no demuestra, por sí solo, quién
              operaba el buque. Esa atribución sigue siendo del sumario.
            </li>
            <li>
              El manual también examina la legalidad de la recolección y los
              derechos de las personas. SICEN deja constancia de los accesos.
              No decide si la recolección fue lícita.
            </li>
          </ul>
          <p>
            En conjunto, SICEN le da a la Prefectura un cuadro marítimo
            compartido, un despacho deportivo que avisa solo cuando el tránsito
            se calla o se pasa de hora, y un camino para pasar de la vigilancia
            al respaldo de una actuación sin depender de la memoria de una
            guardia.
          </p>
        </article>
      </div>
    </Layout>
  );
}
