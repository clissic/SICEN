import { useState } from "react";
import { Link } from "react-router-dom";
import {
  originDataAisByMmsi,
  originDataPin,
} from "../api/client.js";
import { IdentitySummaryCard, shortHash } from "../components/IdentitySummaryCard.jsx";
import { Layout } from "../components/Layout.jsx";

function formatUtc(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

function meters(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `${n} m`;
}

function vesselNote(vessel) {
  if (!vessel) return "";
  if (vessel.inRegistry) {
    return "Este MMSI está en la base de buques de SICEN. Los datos de arriba priorizan ese registro.";
  }
  if (vessel.nameSource === "mensajes") {
    return "Este MMSI no está en la base de buques de SICEN. El nombre sale de los mensajes AIS de este rango.";
  }
  if (vessel.nameSource === "cuadro") {
    return "Este MMSI no está en la base de buques de SICEN. El nombre sale del cuadro que El Centinela tiene en este momento, no del archivo del rango.";
  }
  return "En este rango no aparece nombre, distintivo ni OMI, y el MMSI no está en la base de buques.";
}

function vesselFields(vessel) {
  if (!vessel) return [];
  const registry = vessel.registry || {};
  return [
    { label: "MMSI", value: vessel.mmsi },
    { label: "OMI", value: vessel.imo },
    { label: "Distintivo", value: vessel.callsign },
    { label: "Bandera", value: vessel.flag },
    { label: "Tipo", value: vessel.shipType },
    { label: "Matrícula", value: registry.nationalRegistryNumber },
    { label: "Puerto de registro", value: registry.portOfRegistry },
    { label: "Propietario", value: registry.owner },
    { label: "Destino declarado", value: vessel.destination },
    { label: "Eslora aproximada", value: meters(vessel.lengthM) },
    { label: "Manga aproximada", value: meters(vessel.beamM) },
    { label: "Calado", value: meters(vessel.draughtM) },
  ];
}

function toLocalInputValue(date) {
  const d = date instanceof Date ? date : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function OriginDataPage() {
  const [mmsi, setMmsi] = useState("");
  const [from, setFrom] = useState(() => {
    const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return toLocalInputValue(d);
  });
  const [to, setTo] = useState(() => toLocalInputValue(new Date()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [pinLabel, setPinLabel] = useState("");
  const [pinMsg, setPinMsg] = useState("");

  async function handleSearch(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setPinMsg("");
    try {
      const data = await originDataAisByMmsi({
        mmsi: String(mmsi).trim(),
        from: from ? new Date(from).toISOString() : "",
        to: to ? new Date(to).toISOString() : "",
      });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err?.message || "No se pudo consultar el AIS crudo.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePin() {
    setPinMsg("");
    setError("");
    try {
      const data = await originDataPin({
        kind: "aisRawMessage",
        mmsi: String(mmsi).trim(),
        from: from ? new Date(from).toISOString() : "",
        to: to ? new Date(to).toISOString() : "",
        label: pinLabel,
      });
      setPinMsg(
        `Fijados ${data.modified ?? 0} mensajes. El TTL no los borrará.`
      );
    } catch (err) {
      setError(err?.message || "No se pudieron fijar los mensajes.");
    }
  }

  const messages = Array.isArray(result?.messages) ? result.messages : [];
  const gaps = Array.isArray(result?.gaps) ? result.gaps : [];
  const hashChecks = Array.isArray(result?.hashChecks) ? result.hashChecks : [];

  return (
    <Layout>
      <div className="container py-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <div>
            <h3 className="m-0">Datos de origen (AIS)</h3>
            <p className="text-muted small mb-0 mt-1">
              Mensajes crudos por MMSI, huecos de señal y verificación de
              huella SHA-256.
            </p>
          </div>
          <Link className="btn btn-outline-secondary btn-sm" to="/evidencia-digital">
            Volver
          </Link>
        </div>

        <form className="row g-3 align-items-end mb-4" onSubmit={handleSearch}>
          <div className="col-12 col-md-3">
            <label className="form-label" htmlFor="origin_mmsi">
              MMSI
            </label>
            <input
              id="origin_mmsi"
              className="form-control"
              value={mmsi}
              onChange={(e) => setMmsi(e.target.value)}
              placeholder="9 dígitos"
              autoComplete="off"
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label" htmlFor="origin_from">
              Desde
            </label>
            <input
              id="origin_from"
              type="datetime-local"
              className="form-control"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label" htmlFor="origin_to">
              Hasta
            </label>
            <input
              id="origin_to"
              type="datetime-local"
              className="form-control"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
          <div className="col-12 col-md-3">
            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={loading}
            >
              Consultar
            </button>
          </div>
        </form>

        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}
        {pinMsg ? (
          <div className="alert alert-success" role="status">
            {pinMsg}
          </div>
        ) : null}

        {result ? (
          <>
            <IdentitySummaryCard
              eyebrow="Buque"
              title={result.vessel?.name || `MMSI ${result.mmsi || mmsi}`}
              subtitle={
                result.vessel?.inRegistry
                  ? result.vessel?.registry?.vesselType || "En la base de buques"
                  : "Fuera de la base de buques"
              }
              note={vesselNote(result.vessel)}
              fields={vesselFields(result.vessel || { mmsi: result.mmsi })}
            />

            <div
              className={`alert ${
                result.evidenceIntact ? "alert-success" : "alert-warning"
              }`}
              role="status"
            >
              <div className="d-flex align-items-center gap-2">
                <span className="material-symbols-outlined" aria-hidden>
                  {result.evidenceIntact ? "verified" : "gpp_bad"}
                </span>
                <span>
                  {result.evidenceIntact
                    ? "Las huellas de los mensajes coinciden."
                    : "Hay mensajes cuya huella no coincide."}
                </span>
              </div>
            </div>

            <div className="row g-2 align-items-end mb-3">
              <div className="col-12 col-md-8">
                <label className="form-label" htmlFor="origin_pin_label">
                  Etiqueta al fijar (caso / sumario)
                </label>
                <input
                  id="origin_pin_label"
                  className="form-control"
                  value={pinLabel}
                  onChange={(e) => setPinLabel(e.target.value)}
                  placeholder="Ej.: Causa PREMO-2026-12"
                />
              </div>
              <div className="col-12 col-md-4">
                <button
                  type="button"
                  className="btn btn-outline-primary w-100"
                  onClick={handlePin}
                  disabled={!messages.length}
                >
                  Fijar rango (sin TTL)
                </button>
              </div>
            </div>

            <h5 className="mb-2">
              Huecos de señal ({gaps.length})
            </h5>
            <div className="table-responsive mb-4">
              <table className="table table-sm table-bordered align-middle">
                <thead>
                  <tr>
                    <th>Inicio</th>
                    <th>Fin</th>
                    <th>Minutos</th>
                    <th>Umbral</th>
                    <th>Fuente antes</th>
                    <th>Fuente después</th>
                  </tr>
                </thead>
                <tbody>
                  {gaps.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted">
                        Sin huecos en el rango.
                      </td>
                    </tr>
                  ) : (
                    gaps.map((gap) => (
                      <tr key={String(gap._id)}>
                        <td className="small">{formatUtc(gap.gapStartedAt)}</td>
                        <td className="small">{formatUtc(gap.gapEndedAt)}</td>
                        <td>{gap.gapMinutes}</td>
                        <td>{gap.thresholdMinutes}</td>
                        <td className="small">{gap.beforeSource || "—"}</td>
                        <td className="small">{gap.afterSource || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <h5 className="mb-2">
              Mensajes ({messages.length})
            </h5>
            <div className="table-responsive">
              <table className="table table-sm table-striped align-middle">
                <thead>
                  <tr>
                    <th>Recibido (UTC)</th>
                    <th>Fuente</th>
                    <th>Hora del mensaje</th>
                    <th>SHA-256</th>
                    <th>Hash</th>
                    <th>Crudo</th>
                  </tr>
                </thead>
                <tbody>
                  {messages.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-muted">
                        No hay mensajes en el rango.
                      </td>
                    </tr>
                  ) : (
                    messages.map((msg) => {
                      const check = hashChecks.find(
                        (item) => item.id === String(msg._id)
                      );
                      return (
                        <tr key={String(msg._id)}>
                          <td className="small">
                            {formatUtc(msg.receivedAt)}
                          </td>
                          <td className="small">{msg.source}</td>
                          <td className="small">
                            {formatUtc(msg.messageTime)}
                          </td>
                          <td
                            className="small font-monospace"
                            title={msg.rawSha256}
                          >
                            {shortHash(msg.rawSha256)}
                          </td>
                          <td>
                            {check?.matches ? (
                              <span className="badge text-bg-success">
                                OK
                              </span>
                            ) : (
                              <span className="badge text-bg-danger">
                                Fallo
                              </span>
                            )}
                          </td>
                          <td className="small font-monospace text-break">
                            {String(msg.raw || "").slice(0, 160)}
                            {String(msg.raw || "").length > 160 ? "…" : ""}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </Layout>
  );
}
