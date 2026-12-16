import { Command } from 'commander';
import dotenv from 'dotenv';
import { parseTrustProxy } from '../utils/trustProxy.util.js';

const program = new Command();
program.option('--mode <mode>', 'Work mode', 'DEVELOPMENT');
program.parse();

const workMode = program.opts().mode;

dotenv.config({
  path: workMode === 'DEVELOPMENT' ? './.env.development' : './.env.production',
  quiet: true,
});

const jwtSecretFromEnv = process.env.JWT_SECRET;
if (workMode === 'PRODUCTION' && !jwtSecretFromEnv) {
  console.error(
    "[SICEN-back] JWT_SECRET es obligatorio en producción (.env.production)."
  );
  process.exit(1);
}
const mongoUriFromEnv = String(process.env.MONGO_URI || "").trim();
if (
  workMode === 'PRODUCTION' &&
  !/^mongodb(\+srv)?:\/\//i.test(mongoUriFromEnv)
) {
  console.error(
    "[SICEN-back] MONGO_URI es obligatorio en producción (.env.production) y debe ser una URI mongodb:// o mongodb+srv://."
  );
  process.exit(1);
}
if (workMode === 'PRODUCTION' && !String(process.env.CORS_ORIGIN || "").trim()) {
  console.error(
    "[SICEN-back] CORS_ORIGIN es obligatorio en producción (.env.production)."
  );
  process.exit(1);
}
const jwtSecret =
  jwtSecretFromEnv ||
  "dev-insecure-jwt-secret-cambiar-en-produccion-min-32-chars!";

if (workMode === 'DEVELOPMENT' && !jwtSecretFromEnv) {
  console.warn(
    "\n⚠️  [SICEN-back] JWT_SECRET no configurado. Se usa un secret inseguro por defecto."
  );
  console.warn(
    "   Para desarrollo, defina JWT_SECRET en .env.development con un valor único."
  );
  console.warn(
    "   Genere uno con: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\" \n"
  );
}

const mfaKeyFromEnv = process.env.MFA_ENCRYPTION_KEY;
if (workMode === "PRODUCTION" && !mfaKeyFromEnv) {
  console.error(
    "[SICEN-back] MFA_ENCRYPTION_KEY es obligatorio en producción (.env.production)."
  );
  process.exit(1);
}
const mfaEncryptionKey = mfaKeyFromEnv || jwtSecret;

function stripTrailingSlash(url) {
  if (!url || typeof url !== "string") return "";
  return url.replace(/\/+$/, "");
}

const port = process.env.PORT || "3000";

/** URL pública de la app (SPA + API en el mismo host). Emails de recuperación enlazan aquí. */
const publicAppUrl = stripTrailingSlash(
  process.env.PUBLIC_APP_URL ||
    process.env.API_URL ||
    `http://localhost:${port}`
);

/**
 * Base URL para assets servidos en correos (`{emailAssetsBaseUrl}/img/Logo-PNN-Blanco.png`).
 * Definí `EMAIL_LOGO_BASE_URL` si el logo debe resolverse desde otro origen (CDN/subdominio).
 * Si está vacío, usa la misma base que la app (`PUBLIC_APP_URL` / `API_URL` / localhost).
 */
const emailAssetsBaseUrl =
  stripTrailingSlash(process.env.EMAIL_LOGO_BASE_URL || "") || publicAppUrl;

export default {
  mode: workMode,
  port: process.env.PORT,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  mongoUri: process.env.MONGO_URI || "",
  /** Usuario Mongo (opcional). Si MONGO_URI no trae userinfo, db-connection lo inyecta. */
  mongoUser: process.env.MONGO_USER || "",
  /**
   * Contraseña Mongo (opcional). Preferir MONGO_PASSWORD;
   * MONGODB_PASSWORD queda como alias legacy.
   */
  mongoPassword:
    process.env.MONGO_PASSWORD || process.env.MONGODB_PASSWORD || "",
  /** Clave AES-256-GCM del secreto TOTP. En producción es obligatoria (distinta de JWT_SECRET). */
  mfaEncryptionKey,
  mfaChallengeExpiresIn: process.env.MFA_CHALLENGE_EXPIRES_IN || "5m",
  githubSecret: process.env.GITHUB_LOGIN_SECRET,
  persistence: process.env.PERSISTENCE,
  googleEmail: process.env.GOOGLE_EMAIL,
  googlePass: process.env.GOOGLE_PASS,
  twilioSID: process.env.TWILIO_ACCOUNT_SID,
  twilioToken: process.env.TWILIO_AUTH_TOKEN,
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER,
  loggerEnv: process.env.LOGGER_ENV,
  /**
   * Forzar archivo (`true`) o consola (`false`).
   * Si falta: archivo solo en producción local; consola en Docker.
   */
  logToFile: process.env.LOG_TO_FILE,
  apiUrl: process.env.API_URL,
  publicAppUrl,
  emailAssetsBaseUrl,
  /** API key de https://aisstream.io (capa AIS de El Centinela). Vacío = capa deshabilitada. */
  aisStreamApiKey: process.env.AIS_STREAM_API_KEY || "",
  /** Bounding box AIS: latMin,lonMin,latMax,lonMax (default Río de la Plata; AISStream cubre poco MVD). */
  aisBbox: process.env.AIS_BBOX || "",
  /**
   * Bounding box Skylight (detecciones / frames / AOIs): latMin,lonMin,latMax,lonMax.
   * Si está vacío, usa AIS_BBOX y luego el default amplio (Uruguay + Río de la Plata / Atlántico).
   */
  skylightBbox: process.env.SKYLIGHT_BBOX || "",
  /** API key Skylight (detecciones satelitales / IUU). Vacío = capas Skylight deshabilitadas. */
  skylightApiKey: process.env.SKYLIGHT_API_KEY || "",
  /** TTL cache proxy Skylight (ms). Default 5 min. */
  skylightCacheTtlMs: Number(process.env.SKYLIGHT_CACHE_TTL_MS) || 300_000,
  /**
   * Token Bearer Global Fishing Watch (identidad MMSI→OMI en capa AIS).
   * Uso no comercial. Vacío = enriquecimiento GFW deshabilitado.
   * https://globalfishingwatch.org/our-apis/
   */
  gfwApiToken: process.env.GFW_API_TOKEN || "",
  /** TTL cache identidad GFW (ms). Default 7 días. */
  gfwIdentityCacheTtlMs:
    Number(process.env.GFW_IDENTITY_CACHE_TTL_MS) || 604_800_000,
  /** TTL cache eventos GFW (ms). Default 5 min. */
  gfwEventsCacheTtlMs: Number(process.env.GFW_EVENTS_CACHE_TTL_MS) || 300_000,
  /**
   * Bounding box FIU LAC IUU: latMin,lonMin,latMax,lonMax.
   * Si vacío → AIS_BBOX → default LAC amplio.
   */
  fiuIuuBbox: process.env.FIU_IUU_BBOX || "",
  /** TTL cache proxy FIU IUU (ms). Default 5 min. */
  fiuIuuCacheTtlMs: Number(process.env.FIU_IUU_CACHE_TTL_MS) || 300_000,
  /** TTL cache proxy viento Open-Meteo (ms). Default 10 min. */
  windCacheTtlMs: Number(process.env.WIND_CACHE_TTL_MS) || 600_000,
  /** TTL cache proxy corrientes Open-Meteo Marine (ms). Default 10 min. */
  currentsCacheTtlMs: Number(process.env.CURRENTS_CACHE_TTL_MS) || 600_000,
  /** TTL cache proxy oleaje Open-Meteo Marine (ms). Default 10 min. */
  wavesCacheTtlMs: Number(process.env.WAVES_CACHE_TTL_MS) || 600_000,
  /** TTL cache batimetría GEBCO (ms). Default 7 días (dato estático). */
  bathymetryCacheTtlMs:
    Number(process.env.BATHYMETRY_CACHE_TTL_MS) || 604_800_000,
  /** TTL cache límites marítimos MarineRegions (ms). Default 7 días. */
  maritimeBoundariesCacheTtlMs:
    Number(process.env.MARITIME_BOUNDARIES_CACHE_TTL_MS) || 604_800_000,
  /**
   * Simulador HC (SICEN-sim). Requiere worker Python en HC_SIM_URL.
   * HC_SIM_ENABLED=true|1 para habilitar.
   */
  hcSimEnabled: /^(1|true|yes)$/i.test(
    String(process.env.HC_SIM_ENABLED || "").trim()
  ),
  hcSimUrl: process.env.HC_SIM_URL || "http://127.0.0.1:8091",
  /** Timeout llamada a SICEN-sim (ms). Default 120 s. */
  hcSimTimeoutMs: Number(process.env.HC_SIM_TIMEOUT_MS) || 120_000,
  /**
   * Simulador SAR (mismo worker HC_SIM_URL).
   * SAR_SIM_ENABLED=true|1 para habilitar.
   */
  sarSimEnabled: /^(1|true|yes)$/i.test(
    String(process.env.SAR_SIM_ENABLED || "").trim()
  ),
  /**
   * Habilitar receptor UDP NMEA AIS local (receptor RTL-SDR con AIS-catcher).
   * AIS_NMEA_UDP_ENABLED=true|1 para habilitar.
   * Default: false (deshabilitado hasta que se configure el hardware).
   */
  aisNmeaUdpEnabled: /^(1|true|yes)$/i.test(
    String(process.env.AIS_NMEA_UDP_ENABLED || "").trim()
  ),
  /** Puerto UDP donde escuchar mensajes NMEA (!AIVDM / !AIVDO). Default: 10110. */
  aisNmeaUdpPort: Number(process.env.AIS_NMEA_UDP_PORT) || 10110,
  /**
   * Host donde escuchar UDP NMEA. Default: 127.0.0.1 (solo local).
   * Usar 0.0.0.0 únicamente si AIS-catcher corre en otra máquina/contenedor,
   * junto con AIS_NMEA_UDP_ALLOWED_IPS y/o firewall.
   */
  aisNmeaUdpHost: String(process.env.AIS_NMEA_UDP_HOST || "").trim() || "127.0.0.1",
  /** Allowlist opcional de IPs origen (coma-separadas). Vacío = cualquier origen que llegue al bind. */
  aisNmeaUdpAllowedIps: String(process.env.AIS_NMEA_UDP_ALLOWED_IPS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  originDataEnabled: !/^(0|false|no)$/i.test(
    String(process.env.ORIGIN_DATA_ENABLED || "true").trim()
  ),
  originBatchSize: Math.min(
    Math.max(1, Number(process.env.ORIGIN_BATCH_SIZE) || 50),
    500
  ),
  originFlushMs: Math.min(
    Math.max(100, Number(process.env.ORIGIN_FLUSH_MS) || 2000),
    60_000
  ),
  aisRawTtlDays: Math.min(
    Math.max(1, Number(process.env.AIS_RAW_TTL_DAYS) || 7),
    365
  ),
  providerResponseTtlDays: Math.min(
    Math.max(1, Number(process.env.PROVIDER_RESPONSE_TTL_DAYS) || 30),
    365
  ),
  simulationRunTtlDays: Math.min(
    Math.max(1, Number(process.env.SIMULATION_RUN_TTL_DAYS) || 90),
    730
  ),
  aisSignalGapMinutes: Math.min(
    Math.max(1, Number(process.env.AIS_SIGNAL_GAP_MINUTES) || 15),
    24 * 60
  ),
  storageDriver: String(process.env.STORAGE_DRIVER || "local")
    .trim()
    .toLowerCase() === "s3"
    ? "s3"
    : "local",
  s3Bucket: String(process.env.S3_BUCKET || "").trim(),
  s3Region: String(process.env.S3_REGION || "us-east-1").trim() || "us-east-1",
  s3Endpoint: String(process.env.S3_ENDPOINT || "").trim(),
  s3ForcePathStyle: /^(1|true|yes)$/i.test(
    String(process.env.S3_FORCE_PATH_STYLE || "").trim()
  ),
  s3AccessKeyId: String(process.env.S3_ACCESS_KEY_ID || "").trim(),
  s3SecretAccessKey: String(process.env.S3_SECRET_ACCESS_KEY || "").trim(),
  s3ServerSideEncryption: (() => {
    const raw = String(process.env.S3_SERVER_SIDE_ENCRYPTION || "AES256")
      .trim()
      .toLowerCase();
    if (raw === "none" || raw === "off" || raw === "false" || raw === "0") {
      return "none";
    }
    if (raw === "aws:kms" || raw === "kms") return "aws:kms";
    return "AES256";
  })(),
  s3KmsKeyId: String(
    process.env.KMS_KEY_ID || process.env.S3_KMS_KEY_ID || ""
  ).trim(),
  s3SendChecksum: !/^(0|false|no)$/i.test(
    String(process.env.S3_SEND_CHECKSUM || "true").trim()
  ),
  s3SignedUrlTtlSeconds: Math.min(
    Math.max(600, Number(process.env.S3_SIGNED_URL_TTL_SECONDS) || 900),
    900
  ),
  storageUploadsPerUserPerDay: Math.min(
    Math.max(1, Number(process.env.STORAGE_UPLOADS_PER_USER_PER_DAY) || 100),
    10_000
  ),
  evidencePackageSigningAlg: String(
    process.env.EVIDENCE_PACKAGE_SIGNING_ALG || "ed25519"
  )
    .trim()
    .toLowerCase(),
  evidencePackageKeyVersion: String(
    process.env.EVIDENCE_PACKAGE_KEY_VERSION || "v1"
  ).trim(),
  evidencePackagePrivateKey: String(
    process.env.EVIDENCE_PACKAGE_PRIVATE_KEY || ""
  ),
  evidencePackagePublicKey: String(
    process.env.EVIDENCE_PACKAGE_PUBLIC_KEY || ""
  ),
  evidencePackageDownloadTtlSeconds: Math.min(
    Math.max(600, Number(process.env.EVIDENCE_PACKAGE_DOWNLOAD_TTL_SECONDS) || 900),
    900
  ),
};

if (
  String(process.env.STORAGE_DRIVER || "local").trim().toLowerCase() === "s3" &&
  !String(process.env.S3_BUCKET || "").trim()
) {
  console.error(
    "[SICEN-back] STORAGE_DRIVER=s3 requiere S3_BUCKET (y conviene S3_REGION; default us-east-1). Con endpoint propio (MinIO/Garage) también definí S3_ENDPOINT y S3_FORCE_PATH_STYLE=true."
  );
  process.exit(1);
}