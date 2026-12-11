import { Link } from "react-router-dom";
import { Layout } from "../components/Layout.jsx";

const ICON_TILE = { fontSize: "0.95rem", marginTop: "0.15rem" };

/** Anexo D (UNODC), servido desde `public/files`. */
const MDA_MANUAL_HREF =
  "/files/Annex%20D%20-%20MANUAL%20MARITIME%20DOMAIN%20AWARENESS%20AND%20DIGITAL%20EVIDENCE.pdf";

export function EvidenciaDigitalMenuPage() {
  return (
    <Layout>
      <div className="container py-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <h3 className="m-0">Evidencia digital</h3>
          <Link className="btn btn-outline-secondary btn-sm" to="/home">
            Menú principal
          </Link>
        </div>

        <div className="row row-cols-1 row-cols-md-3 g-3">
          <div className="col">
            <Link className="text-decoration-none" to="/evidencia-digital/custodia">
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <div className="d-flex align-items-start gap-2">
                    <span
                      className="material-symbols-outlined me-1 px-2 py-1 border border-secondary rounded-1 bg-secondary text-white flex-shrink-0"
                      style={ICON_TILE}
                      aria-hidden
                    >
                      policy
                    </span>
                    <div className="min-w-0">
                      <div className="fw-semibold text-body">CADENA DE CUSTODIA</div>
                      <div className="text-muted small">
                        Historial, verificación y paquete de evidencia.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </div>

          <div className="col">
            <Link
              className="text-decoration-none"
              to="/evidencia-digital/datos-origen"
            >
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <div className="d-flex align-items-start gap-2">
                    <span
                      className="material-symbols-outlined me-1 px-2 py-1 border border-secondary rounded-1 bg-secondary text-white flex-shrink-0"
                      style={ICON_TILE}
                      aria-hidden
                    >
                      satellite_alt
                    </span>
                    <div className="min-w-0">
                      <div className="fw-semibold text-body">DATOS DE ORIGEN</div>
                      <div className="text-muted small">
                        AIS crudo, huecos de señal y fijación a causa.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </div>

          <div className="col">
            <a
              className="text-decoration-none"
              href={MDA_MANUAL_HREF}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className="card h-100 shadow-sm">
                <div className="card-body">
                  <div className="d-flex align-items-start gap-2">
                    <span
                      className="material-symbols-outlined me-1 px-2 py-1 border border-secondary rounded-1 bg-secondary text-white flex-shrink-0"
                      style={ICON_TILE}
                      aria-hidden
                    >
                      menu_book
                    </span>
                    <div className="min-w-0">
                      <div className="fw-semibold text-body">MANUAL UNODC</div>
                      <div className="text-muted small">
                        Maritime Domain Awareness and Digital Evidence. Anexo D.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </Layout>
  );
}
