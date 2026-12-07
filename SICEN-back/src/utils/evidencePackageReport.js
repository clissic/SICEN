function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rowsFromFiles(files) {
  return (files || [])
    .map(
      (file) => `<tr>
  <td>${escapeHtml(file.name)}</td>
  <td>${escapeHtml(file.mimeType || file.type || "—")}</td>
  <td>${escapeHtml(String(file.sizeBytes ?? "—"))}</td>
  <td><code>${escapeHtml(file.sha256 || "")}</code></td>
  <td>${escapeHtml(file.capturedAt || "—")}</td>
  <td>${escapeHtml(file.origin || "—")}</td>
</tr>`
    )
    .join("\n");
}

export function buildEvidencePackageHtmlReport({
  manifest,
  caseSummary,
  custody,
  originSummary,
}) {
  const generatedAt = escapeHtml(manifest?.generatedAtUtc || "");
  const caseId = escapeHtml(manifest?.caseId || "");
  const caseType = escapeHtml(manifest?.caseType || "");
  const generatedBy = escapeHtml(manifest?.generatedBy?.email || "");
  const commit = escapeHtml(manifest?.sicenCommit || "");
  const keyVersion = escapeHtml(manifest?.signing?.keyVersion || "");
  const algorithm = escapeHtml(manifest?.signing?.algorithm || "");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Informe de paquete de evidencia — SICEN</title>
  <style>
    :root { color-scheme: light dark; }
    body { font-family: system-ui, sans-serif; margin: 2rem; line-height: 1.45; }
    h1, h2 { margin-top: 1.6rem; }
    table { border-collapse: collapse; width: 100%; margin: 1rem 0; }
    th, td { border: 1px solid #8884; padding: 0.4rem 0.55rem; text-align: left; vertical-align: top; }
    code, pre { font-family: ui-monospace, monospace; font-size: 0.85em; word-break: break-all; }
    .muted { opacity: 0.8; }
    .box { border: 1px solid #8884; padding: 0.9rem 1rem; border-radius: 0.4rem; }
  </style>
</head>
<body>
  <h1>Paquete de evidencia SICEN</h1>
  <p class="muted">Informe legible para causa o sumario. No sustituye el material original del ZIP.</p>

  <div class="box">
    <p><strong>Caso:</strong> ${caseType} · ${caseId}</p>
    <p><strong>Generado (UTC):</strong> ${generatedAt}</p>
    <p><strong>Generado por:</strong> ${generatedBy}</p>
    <p><strong>Versión SICEN (commit):</strong> <code>${commit}</code></p>
    <p><strong>Firma:</strong> ${algorithm} · clave ${keyVersion}</p>
  </div>

  <h2>1. Resumen del caso</h2>
  <pre>${escapeHtml(JSON.stringify(caseSummary || {}, null, 2))}</pre>

  <h2>2. Metodología y limitaciones</h2>
  <ul>
    <li><strong>Dato observado:</strong> archivos de evidencia con huella SHA-256 al momento de la captura o backfill; mensajes AIS crudos; respuestas de proveedores guardadas tal cual llegaron.</li>
    <li><strong>Dato estimado o simulado:</strong> corridas de simulación (HC/SAR). Son resultados de modelo con supuestos de forzantes, semilla y versión del motor; no son observaciones instrumentales.</li>
    <li><strong>Limitaciones:</strong> el paquete refleja el estado del caso al momento de la generación. Versiones previas de archivos se incluyen si existen. Los datos de origen solo se incluyen si están fijados o vinculados al caso. No se incluyen datos personales ajenos al caso.</li>
  </ul>

  <h2>3. Archivos de evidencia</h2>
  <table>
    <thead>
      <tr>
        <th>Nombre</th><th>Tipo</th><th>Tamaño</th><th>SHA-256</th><th>Captura</th><th>Origen</th>
      </tr>
    </thead>
    <tbody>
      ${rowsFromFiles(manifest?.files || [])}
    </tbody>
  </table>

  <h2>4. Cadena de custodia del caso</h2>
  <p>Entradas: ${escapeHtml(String(custody?.entries?.length ?? 0))}. Cadena global intacta al generar: ${
    custody?.chainIntact ? "sí" : "no"
  }.</p>
  <pre>${escapeHtml(
    JSON.stringify(
      (custody?.entries || []).map((entry) => ({
        sequence: entry.sequence,
        at: entry.at,
        action: entry.action,
        actorEmail: entry.actorEmail,
        entryHash: entry.entryHash,
        prevEntryHash: entry.prevEntryHash,
        beforeHash: entry.beforeHash,
        afterHash: entry.afterHash,
      })),
      null,
      2
    )
  )}</pre>

  <h2>5. Datos de origen incluidos</h2>
  <pre>${escapeHtml(JSON.stringify(originSummary || {}, null, 2))}</pre>

  <h2>6. Cómo verificar el paquete</h2>
  <ol>
    <li>Descomprimir el ZIP sin alterar el contenido.</li>
    <li>Recalcular el SHA-256 de cada archivo listado en <code>SHA256SUMS</code> y comparar.</li>
    <li>Verificar la firma Ed25519 de <code>SHA256SUMS</code> con <code>publickey.pem</code> o la clave pública publicada por SICEN (<code>SIGNATURE.json</code>).</li>
    <li>Comprobar los hashes encadenados de <code>custody/chain.json</code> (cada <code>entryHash</code> debe derivar del payload canónico y del <code>prevEntryHash</code>).</li>
    <li>Opcional: <code>cd SICEN-back &amp;&amp; npm run verify:evidence-package -- /ruta/al/paquete.zip</code></li>
  </ol>
</body>
</html>`;
}
