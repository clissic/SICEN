export function VoidedFilterSelect({ id, value, onChange }) {
  return (
    <div className="col-12 col-md-6 col-lg-4">
      <label className="form-label" htmlFor={id}>
        Registros anulados
      </label>
      <select
        id={id}
        className="form-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Ocultar anuladas</option>
        <option value="include">Incluir anuladas</option>
        <option value="only">Solo anuladas</option>
      </select>
    </div>
  );
}
