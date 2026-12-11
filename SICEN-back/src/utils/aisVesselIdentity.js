/**
 * Identidad legible de un buque a partir del crudo AIS guardado
 * (AISStream JSON). No decodifica NMEA.
 */

function cleanText(value) {
  const text = String(value ?? "")
    .replace(/@+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text || text === "0") return "";
  return text;
}

function positiveInt(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  const n = Number(digits);
  if (!Number.isInteger(n) || n <= 0) return "";
  return String(n);
}

function positiveNumber(value) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

/** Etiqueta corta del código de tipo AIS (ITU-R M.1371). */
export function aisShipTypeLabel(code) {
  const n = Number(code);
  if (!Number.isInteger(n) || n <= 0) return "";
  if (n === 30) return "Pesca";
  if (n === 31 || n === 32) return "Remolque";
  if (n === 33) return "Draga";
  if (n === 34) return "Buceo";
  if (n === 35) return "Militar";
  if (n === 36) return "Vela";
  if (n === 37) return "Embarcación de recreo";
  if (n >= 40 && n <= 49) return "Alta velocidad";
  if (n === 50) return "Práctico";
  if (n === 51) return "Búsqueda y rescate";
  if (n === 52) return "Remolcador";
  if (n === 53) return "Servicio portuario";
  if (n === 55) return "Fuerza de seguridad";
  if (n >= 60 && n <= 69) return "Pasajeros";
  if (n >= 70 && n <= 79) return "Carga";
  if (n >= 80 && n <= 89) return "Tanque";
  if (n >= 90 && n <= 99) return "Otro";
  return `Tipo AIS ${n}`;
}

function emptyIdentity() {
  return {
    name: "",
    imo: "",
    callsign: "",
    flag: "",
    shipType: "",
    destination: "",
    lengthM: null,
    beamM: null,
    draughtM: null,
  };
}

function dimensionsMeters(dimension) {
  const a = positiveNumber(dimension?.A ?? dimension?.a);
  const b = positiveNumber(dimension?.B ?? dimension?.b);
  const c = positiveNumber(dimension?.C ?? dimension?.c);
  const d = positiveNumber(dimension?.D ?? dimension?.d);
  return {
    lengthM: a != null && b != null ? Math.round((a + b) * 10) / 10 : null,
    beamM: c != null && d != null ? Math.round((c + d) * 10) / 10 : null,
  };
}

/**
 * @param {string} raw
 */
export function identityFromRaw(raw) {
  const text = String(raw ?? "").trim();
  if (!text.startsWith("{")) return emptyIdentity();
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return emptyIdentity();
  }
  if (!obj || typeof obj !== "object") return emptyIdentity();

  const meta = obj.MetaData || obj.metadata || {};
  const message = obj.Message || obj.message || {};
  const staticData =
    message.ShipStaticData || message.shipStaticData || obj.static || {};
  const dims = dimensionsMeters(staticData.Dimension || staticData.dimension);
  const draught = positiveNumber(
    staticData.MaximumStaticDraught ?? staticData.draught
  );
  const typeCode = staticData.Type ?? staticData.type ?? obj.shipType;

  return {
    name: cleanText(
      staticData.Name ||
        meta.ShipName ||
        meta.shipName ||
        obj.name ||
        obj.shipName ||
        obj.vesselName
    ),
    imo: positiveInt(
      staticData.ImoNumber ?? meta.ImoNumber ?? obj.imo ?? obj.imoNumber
    ),
    callsign: cleanText(
      staticData.CallSign || meta.CallSign || obj.callsign || obj.callSign
    ),
    flag: cleanText(obj.flag || obj.flagState || meta.Flag),
    shipType:
      typeof typeCode === "string" && Number.isNaN(Number(typeCode))
        ? cleanText(typeCode)
        : aisShipTypeLabel(typeCode),
    destination: cleanText(staticData.Destination || obj.destination),
    lengthM: dims.lengthM,
    beamM: dims.beamM,
    draughtM:
      draught != null && draught < 50 ? Math.round(draught * 10) / 10 : null,
  };
}

/**
 * El mensaje más nuevo que traiga cada dato gana.
 * @param {Array<{ raw?: string }>} messages
 */
export function identityFromMessages(messages) {
  const out = emptyIdentity();
  const list = Array.isArray(messages) ? messages : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const parsed = identityFromRaw(list[i]?.raw);
    for (const key of Object.keys(out)) {
      if (!out[key] && parsed[key]) out[key] = parsed[key];
    }
  }
  return out;
}
