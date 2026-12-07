import { useState } from "react";
import {
  evidencePackageDownload,
  evidencePackageGenerate,
  evidencePackageVerify,
} from "../api/client.js";

/**
 * Botón minimalista para generar / descargar / verificar un paquete de
 * evidencia del caso (admin). Pensado para la vista de custodia.
 */
export function EvidencePackageActions({ entityType, entityId }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [packageInfo, setPackageInfo] = useState(null);
  const [verifyState, setVerifyState] = useState(null);

  const canRun = Boolean(String(entityType || "").trim() && String(entityId || "").trim());

  async function handleGenerate() {
    if (!canRun) {
      setError("Indique el tipo y el identificador del caso.");
      return;
    }
    setBusy(true);
    setError("");
    setVerifyState(null);
    try {
      const data = await evidencePackageGenerate(entityType, entityId);
      setPackageInfo(data);
    } catch (err) {
      setPackageInfo(null);
      setError(err?.message || "No se pudo generar el paquete.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload() {
    if (!packageInfo?.packageId) return;
    setBusy(true);
    setError("");
    try {
      await evidencePackageDownload(packageInfo.packageId, {
        filename: `evidencia-${entityType}-${entityId}.zip`,
      });
    } catch (err) {
      setError(err?.message || "No se pudo descargar el paquete.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    setVerifyState(null);
    try {
      const data = await evidencePackageVerify(file);
      setVerifyState(data);
    } catch (err) {
      setVerifyState(null);
      setError(err?.message || "No se pudo verificar el paquete.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="evidence-package-actions border border-secondary-subtle rounded-2 p-3 bg-body-tertiary">
      <div className="d-flex align-items-start justify-content-between gap-2 flex-wrap">
        <div>
          <div className="d-flex align-items-center gap-2">
            <span className="material-symbols-outlined" aria-hidden>
              folder_zip
            </span>
            <strong>Paquete de evidencia</strong>
          </div>
          <p className="text-muted small mb-0 mt-1">
            Genera un ZIP firmado del caso para causa o sumario.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={busy || !canRun}
            onClick={handleGenerate}
          >
            Generar paquete de evidencia
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            disabled={busy || !packageInfo?.packageId}
            onClick={handleDownload}
          >
            Descargar
          </button>
          <label className="btn btn-sm btn-outline-secondary mb-0">
            Verificar ZIP
            <input
              type="file"
              accept=".zip,application/zip"
              className="d-none"
              disabled={busy}
              onChange={handleVerifyFile}
            />
          </label>
        </div>
      </div>

      {error ? (
        <div className="alert alert-danger py-2 px-3 small mt-3 mb-0" role="alert">
          {error}
        </div>
      ) : null}

      {packageInfo ? (
        <div className="small mt-3 text-muted">
          Generado {packageInfo.generatedAtUtc || "—"}. Caduca{" "}
          {packageInfo.expiresAtUtc || "—"}. Huella ZIP:{" "}
          <code className="user-select-all">
            {packageInfo.zipSha256 || "—"}
          </code>
        </div>
      ) : null}

      {verifyState ? (
        <div
          className={`alert py-2 px-3 small mt-3 mb-0 ${
            verifyState.intact ? "alert-success" : "alert-danger"
          }`}
          role="status"
        >
          <div className="d-flex align-items-center gap-2">
            <span className="material-symbols-outlined" aria-hidden>
              {verifyState.intact ? "verified" : "gpp_bad"}
            </span>
            <div>
              {verifyState.intact
                ? "El paquete está íntegro."
                : "El paquete no está íntegro."}
              {verifyState.filesChecked != null ? (
                <div>Archivos revisados: {verifyState.filesChecked}</div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
