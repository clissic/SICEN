import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { personalFineForVoid, personalFineVoid } from "../api/client.js";
import { ErrorAlert } from "../components/ErrorAlert.jsx";
import { CarFineProveViewer } from "../components/CarFineProveViewer.jsx";
import { Layout } from "../components/Layout.jsx";
import { VoidReasonModal } from "../components/VoidReasonModal.jsx";
import {
  PersonalFineCard,
  formatCI,
  formatPersonName,
} from "../components/PersonalFineCard.jsx";
import { preventNegativeNumberKeys } from "../utils/nonNegativeNumberInput.js";

export function VoidPersonalFinePage() {
  const [num, setNum] = useState("");
  const [preview, setPreview] = useState(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [searching, setSearching] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [voiding, setVoiding] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);

  const closeViewer = useCallback(() => setViewer(null), []);
  const stepViewer = useCallback((delta) => {
    setViewer((current) => {
      if (!current) return current;
      const len = current.items.length;
      if (len <= 1) return current;
      const next = (current.index + delta + len) % len;
      return { ...current, index: next };
    });
  }, []);

  async function loadFine(e) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setPreview(null);
    setSearching(true);
    try {
      const data = await personalFineForVoid(num);
      if (!data.ok || !data.personalFine) {
        setErr(data.msg || "No se encontró la multa.");
        return;
      }
      setPreview(data.personalFine);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setSearching(false);
    }
  }

  async function handleVoid(reason) {
    setVoiding(true);
    setErr("");
    try {
      const data = await personalFineVoid(preview.fine_number, reason);
      setVoidOpen(false);
      setPreview(null);
      setNum("");
      setMsg(
        data.msg || `Multa N° ${preview.fine_number} anulada correctamente.`,
      );
    } finally {
      setVoiding(false);
    }
  }

  return (
    <Layout>
      <div className="container-lg py-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <h3 className="m-0">Anular multa personal</h3>
          <Link
            className="btn btn-outline-secondary btn-sm"
            to="/multas/personales"
          >
            Volver
          </Link>
        </div>

        <div className="card shadow-sm mb-3">
          <div className="card-body p-4">
            <form
              onSubmit={loadFine}
              className="row g-2 align-items-end"
              autoComplete="off"
            >
              <div className="col-12 col-sm-6">
                <label
                  className="form-label"
                  htmlFor="void_personal_fine_number"
                >
                  N° multa
                </label>
                <input
                  id="void_personal_fine_number"
                  className="form-control"
                  type="number"
                  min={0}
                  step={1}
                  onKeyDown={preventNegativeNumberKeys}
                  value={num}
                  onChange={(e) => setNum(e.target.value)}
                  required
                />
              </div>
              <div className="col-12 col-sm-auto">
                <button
                  type="submit"
                  className="btn btn-primary d-inline-flex align-items-center gap-2"
                  disabled={searching}
                  aria-busy={searching}
                >
                  {searching ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm"
                        role="status"
                        aria-hidden
                        style={{
                          width: "1em",
                          height: "1em",
                          borderWidth: "0.15em",
                        }}
                      />
                      <span>Buscando…</span>
                    </>
                  ) : (
                    <>
                      <i className="bi bi-search" aria-hidden />
                      <span>Buscar</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        <ErrorAlert message={err} />
        {msg ? (
          <div className="alert alert-success py-2" role="status">
            {msg}
          </div>
        ) : null}

        {preview ? (
          <>
            <PersonalFineCard
              fine={preview}
              onOpenProve={(info) => setViewer(info)}
            />

            {preview.voidedAt ? null : (
              <>
                <div className="alert alert-warning py-2 mt-3 mb-2 d-flex align-items-center gap-2">
                  <span className="material-symbols-outlined" aria-hidden>
                    warning
                  </span>
                  <span>
                    Revisá los datos antes de anular. La multa y sus pruebas
                    se conservan, pero no se puede volver a activar desde la
                    aplicación.
                  </span>
                </div>

                <div className="d-flex justify-content-end">
                  <button
                    type="button"
                    className="btn btn-danger d-inline-flex align-items-center gap-2"
                    onClick={() => setVoidOpen(true)}
                  >
                    <span className="material-symbols-outlined" aria-hidden>
                      block
                    </span>
                    <span>ANULAR</span>
                  </button>
                </div>
              </>
            )}
          </>
        ) : null}
      </div>

      <VoidReasonModal
        open={voidOpen}
        title="Anular multa personal"
        summary={
          preview ? (
            <ul className="mb-3 ps-3">
              <li>
                N° de multa: <strong>{preview.fine_number}</strong>
              </li>
              {formatPersonName(preview) ? (
                <li>
                  Infractor: <strong>{formatPersonName(preview)}</strong>
                </li>
              ) : null}
              {formatCI(preview.person_ci) ? (
                <li>
                  DNI: <strong>{formatCI(preview.person_ci)}</strong>
                </li>
              ) : null}
              {preview.fine_article ? <li>Art. {preview.fine_article}</li> : null}
            </ul>
          ) : null
        }
        saving={voiding}
        onClose={() => setVoidOpen(false)}
        onConfirm={handleVoid}
      />

      <CarFineProveViewer
        viewer={viewer}
        onClose={closeViewer}
        onStep={stepViewer}
      />
    </Layout>
  );
}
