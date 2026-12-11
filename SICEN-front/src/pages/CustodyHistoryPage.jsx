import { useState } from "react";
import { Link } from "react-router-dom";
import { custodyEntityHistory } from "../api/client.js";
import { EvidencePackageActions } from "../components/EvidencePackageActions.jsx";
import { IdentitySummaryCard, shortHash } from "../components/IdentitySummaryCard.jsx";
import { Layout } from "../components/Layout.jsx";

const ENTITY_OPTIONS = [
  { value: "carFine", label: "Multa de vehículo (número)" },
  { value: "shipFine", label: "Multa de buque (número)" },
  { value: "personalFine", label: "Multa personal (número)" },
  { value: "vesselInspection", label: "Inspección (identificador)" },
];

const ACTION_LABELS = {
  upload: "Subida",
  view: "Consulta",
  download: "Descarga",
  create: "Alta",
  edit: "Edición",
  replace: "Reemplazo",
  remove: "Retiro",
  void: "Anulación",
  approve: "Aprobación",
  cancel: "Cancelación",
  reject: "Rechazo",
  pin: "Fijación",
  unpin: "Liberación",
  migrate: "Migración",
  export: "Exportación",
};

function formatUtc(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toISOString().replace("T", " ").replace(/\.\d{3}Z$/, " UTC");
}

export function CustodyHistoryPage() {
  const [entityType, setEntityType] = useState("carFine");
  const [entityId, setEntityId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const chainOk = result ? Boolean(result.chainIntact) : null;

  async function handleSearch(e) {
    e.preventDefault();
    const id = String(entityId || "").trim();
    if (!id) {
      setError("Indique el identificador de la evidencia o multa.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await custodyEntityHistory(entityType, id);
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err?.message || "No se pudo obtener el historial de custodia.");
    } finally {
      setLoading(false);
    }
  }

  const entries = Array.isArray(result?.entries) ? result.entries : [];
  const hashChecks = Array.isArray(result?.hashChecks) ? result.hashChecks : [];

  return (
    <Layout>
      <div className="container py-4">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
          <div>
            <h3 className="m-0">Cadena de custodia</h3>
            <p className="text-muted small mb-0 mt-1">
              Historial append-only de una evidencia o multa, verificación de
              huellas y estado de la cadena global.
            </p>
          </div>
          <Link className="btn btn-outline-secondary btn-sm" to="/evidencia-digital">
            Volver
          </Link>
        </div>

        <form className="row g-3 align-items-end mb-4" onSubmit={handleSearch}>
          <div className="col-12 col-md-4">
            <label className="form-label" htmlFor="custody_entity_type">
              Tipo
            </label>
            <select
              id="custody_entity_type"
              className="form-select"
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
            >
              {ENTITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label" htmlFor="custody_entity_id">
              Identificador
            </label>
            <input
              id="custody_entity_id"
              className="form-control"
              value={entityId}
              onChange={(e) => setEntityId(e.target.value)}
              placeholder="Número de multa o id de inspección"
              autoComplete="off"
            />
          </div>
          <div className="col-12 col-md-4">
            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={loading}
            >
              Consultar historial
            </button>
          </div>
        </form>

        <div className="mb-4">
          <EvidencePackageActions
            entityType={entityType}
            entityId={entityId}
          />
        </div>

        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}

        {chainOk != null ? (
          <div
            className={`alert ${chainOk ? "alert-success" : "alert-danger"}`}
            role="status"
          >
            <div className="d-flex align-items-center gap-2">
              <span className="material-symbols-outlined" aria-hidden>
                {chainOk ? "verified" : "gpp_bad"}
              </span>
              <div>
                {chainOk
                  ? "La cadena de custodia está intacta."
                  : "La cadena de custodia está rota."}
                {result?.chain?.total != null ? (
                  <div className="small">
                    Entradas globales: {result.chain.total}
                    {result.chain.brokenAt
                      ? ` · Rotura en secuencia ${result.chain.brokenAt}`
                      : ""}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {result ? (
          <>
            {result.subject ? (
              <IdentitySummaryCard
                eyebrow={
                  result.subject.kind === "vessel" ||
                  result.subject.kind === "inspection"
                    ? "Buque del caso"
                    : result.subject.kind === "person"
                      ? "Persona del caso"
                      : result.subject.kind === "vehicle"
                        ? "Vehículo del caso"
                        : "Caso"
                }
                title={result.subject.title}
                subtitle={result.subject.subtitle}
                note={
                  result.subject.found
                    ? ""
                    : "El historial de abajo corresponde al identificador consultado."
                }
                fields={result.subject.fields}
              />
            ) : null}

            <div
              className={`alert ${
                result.evidenceIntact ? "alert-success" : "alert-warning"
              }`}
              role="status"
            >
              {result.evidenceIntact
                ? "Las huellas SHA-256 de los archivos coinciden con el disco."
                : "Hay archivos cuya huella no coincide o no se pudo verificar."}
            </div>

            {hashChecks.length > 0 ? (
              <div className="table-responsive mb-4">
                <table className="table table-sm table-bordered align-middle">
                  <thead>
                    <tr>
                      <th>Archivo</th>
                      <th>SHA-256</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hashChecks.map((item) => (
                      <tr key={`${item.url}-${item.sha256}`}>
                        <td className="small text-break">{item.url || "—"}</td>
                        <td
                          className="small font-monospace"
                          title={item.sha256 || ""}
                        >
                          {shortHash(item.sha256)}
                        </td>
                        <td>
                          {item.matches ? (
                            <span className="badge text-bg-success">
                              Coincide
                            </span>
                          ) : (
                            <span className="badge text-bg-danger">
                              No coincide
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className="table-responsive">
              <table className="table table-sm table-striped align-middle">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Fecha (UTC)</th>
                    <th>Acción</th>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>IP</th>
                    <th>Hash anterior</th>
                    <th>Hash posterior</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-muted">
                        No hay entradas de custodia para este registro.
                      </td>
                    </tr>
                  ) : (
                    entries.map((entry) => (
                      <tr key={`${entry.sequence}-${entry.entryHash}`}>
                        <td>{entry.sequence}</td>
                        <td className="small">{formatUtc(entry.at)}</td>
                        <td>
                          {ACTION_LABELS[entry.action] || entry.action}
                        </td>
                        <td className="small">{entry.actorEmail || "—"}</td>
                        <td className="small">{entry.actorRole || "—"}</td>
                        <td className="small">{entry.ip || "—"}</td>
                        <td
                          className="small font-monospace"
                          title={entry.beforeHash || ""}
                        >
                          {shortHash(entry.beforeHash)}
                        </td>
                        <td
                          className="small font-monospace"
                          title={entry.afterHash || ""}
                        >
                          {shortHash(entry.afterHash)}
                        </td>
                      </tr>
                    ))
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
