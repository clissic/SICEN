/**
 * Ficha corta para identificar un buque, una persona o un vehículo
 * antes de las tablas de evidencia.
 */
export function IdentitySummaryCard({
  eyebrow,
  title,
  subtitle,
  note,
  fields = [],
}) {
  const rows = fields.filter((field) => String(field?.value ?? "").trim());
  return (
    <section className="card shadow-sm mb-4" aria-label={eyebrow || "Identificación"}>
      <div className="card-body">
        {eyebrow ? (
          <div className="text-muted small text-uppercase mb-1">{eyebrow}</div>
        ) : null}
        <h4 className="mb-1">{title || "Sin identificar"}</h4>
        {subtitle ? <div className="text-muted mb-2">{subtitle}</div> : null}
        {note ? <p className="small mb-3">{note}</p> : null}
        {rows.length > 0 ? (
          <dl className="row mb-0">
            {rows.map((field) => (
              <div className="col-12 col-sm-6 col-lg-4 mb-2" key={field.label}>
                <dt className="small text-muted mb-0">{field.label}</dt>
                <dd className="mb-0">{field.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}

export function shortHash(value) {
  const text = String(value || "").trim();
  if (!text) return "—";
  if (text.length <= 18) return text;
  return `${text.slice(0, 8)}…${text.slice(-6)}`;
}
