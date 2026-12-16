/* Sentry: primer import (también via `node --import ./src/instrument.js`). */
import {
  registerSentryExpressErrorHandler,
} from "./instrument.js";
import compression from "compression";
import cors from "cors";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import env from "./config/env.config.js";
import { logger } from "./utils/logger.js";
import { connectMongo } from "./utils/db-connection.js";
import { securityHeaders } from "./middlewares/securityHeaders.js";
import { rejectBrotliMiddleware } from "./middlewares/rejectBrotli.js";
import { mongoSanitizeMiddleware } from "./middlewares/mongoSanitize.js";
import { globalErrorHandler } from "./middlewares/errorHandler.js";
import { ensureAvatarsDirSync } from "./utils/avatarFiles.js";
import { ensureCarFineProvesDirSync } from "./utils/carFineProveFiles.js";
import { ensureShipFineProvesDirSync } from "./utils/shipFineProveFiles.js";
import { ensurePersonalFineProvesDirSync } from "./utils/personalFineProveFiles.js";
import { ensureInspectionPdfsDirSync } from "./utils/inspectionPDFFiles.js";
import { ensureSeafarerLinkIdentityDirSync } from "./utils/seafarerLinkIdentityFiles.js";
import { ensureVesselAdminProofDirSync } from "./utils/vesselAdminProofFiles.js";
import { ensureUnitProcedimientosDirSync } from "./utils/unitProcedimientoFiles.js";
import { usersRouter } from "./routes/users.router.js";
import { sessionsRouter } from "./routes/sessions.router.js";
import { carFinesRouter } from "./routes/carFines.router.js";
import { shipFinesRouter } from "./routes/shipFines.router.js";
import { personalFinesRouter } from "./routes/personalFines.router.js";
import { tokensRouter } from "./routes/tokens.router.js";
import { unitFilesRouter } from "./routes/unitFiles.router.js";
import { unitsRouter } from "./routes/units.router.js";
import { vesselsRouter } from "./routes/vessels.router.js";
import { vesselInspectionsRouter } from "./routes/vesselInspections.router.js";
import { seafarersRouter } from "./routes/seafarers.router.js";
import { licencesRouter } from "./routes/licences.router.js";
import { titlesRouter } from "./routes/titles.router.js";
import { sportMovementsRouter } from "./routes/sportMovements.router.js";
import { notificationsRouter } from "./routes/notifications.router.js";
import { aisRouter } from "./routes/ais.router.js";
import { skylightRouter } from "./routes/skylight.router.js";
import { fiuIuuRouter } from "./routes/fiuIuu.router.js";
import { gfwRouter } from "./routes/gfw.router.js";
import { hcRouter } from "./routes/hc.router.js";
import { sarRouter } from "./routes/sar.router.js";
import { windRouter } from "./routes/wind.router.js";
import { currentsRouter } from "./routes/currents.router.js";
import { wavesRouter } from "./routes/waves.router.js";
import { bathymetryRouter } from "./routes/bathymetry.router.js";
import { maritimeBoundariesRouter } from "./routes/maritimeBoundaries.router.js";
import { mapMarkersRouter } from "./routes/mapMarkers.router.js";
import { mapZonesRouter } from "./routes/mapZones.router.js";
import { mapMeasurementsRouter } from "./routes/mapMeasurements.router.js";
import { seafarerLinksRouter } from "./routes/seafarerLinks.router.js";
import { borderPatrolsRouter } from "./routes/borderPatrols.router.js";
import { borderPatrolTypesRouter } from "./routes/borderPatrolTypes.router.js";
import { filesRouter } from "./routes/files.router.js";
import { custodyRouter } from "./routes/custody.router.js";
import { originDataRouter } from "./routes/originData.router.js";
import { evidencePackagesRouter } from "./routes/evidencePackages.router.js";
import { warmAisBridge } from "./services/aisBridge.service.js";
import { startNmeaReceiver } from "./services/aisNmeaReceiver.service.js";
import {
  getHcStatus,
  isHcSimEnabled,
} from "./services/hcSim.service.js";
import {
  getSarStatus,
  isSarSimEnabled,
} from "./services/sarSim.service.js";
import { startTrackingMonitor } from "./services/sportMovementTracking.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set("trust proxy", env.trustProxy);
const PORT = env.port;

const CLIENT_DIST = path.join(__dirname, "../public");
const CLIENT_INDEX = path.join(CLIENT_DIST, "index.html");
/** Solo montamos la SPA si el build generó index.html (evita ENOENT si /public quedó vacío). */
const hasSpaBuild = fs.existsSync(CLIENT_INDEX);

const httpServer = app.listen(PORT, () => {
  logger.info(`Servidor — http://localhost:${PORT}`);
  if (hasSpaBuild) {
    logger.info(`SPA (React) servida desde ${CLIENT_DIST}`);
  } else if (fs.existsSync(CLIENT_DIST)) {
    logger.warning(
      "Carpeta /public sin index.html (build incompleto o fallido). Ejecutá: cd SICEN-front && npm run build"
    );
  } else {
    logger.warning(
      "No hay build del front en /public. Ejecutá: cd SICEN-front && npm run build"
    );
  }
});

connectMongo();

const isProduction = process.env.NODE_ENV === "production" || env.mode === "PRODUCTION";

let corsOrigins;
if (process.env.CORS_ORIGIN) {
  corsOrigins = process.env.CORS_ORIGIN.split(",").map((s) => s.trim());
} else {
  if (isProduction) {
    logger.error(
      "CORS_ORIGIN es obligatorio en producción. Definilo en .env.production como lista separada por comas."
    );
    process.exit(1);
  }
  corsOrigins = [
    `http://localhost:${PORT}`,
    "http://127.0.0.1:" + PORT,
    "http://localhost:5173",
  ];
  logger.warning(
    `CORS_ORIGIN no definido — usando orígenes de desarrollo: ${corsOrigins.join(", ")}`
  );
}

app.use(securityHeaders);

app.use(
  cors({
    origin: corsOrigins,
    credentials: true,
  })
);

app.use(rejectBrotliMiddleware);

app.use(
  compression({
    filter(req, res) {
      if (req.originalUrl?.startsWith("/api/ais/stream")) return false;
      if (req.originalUrl?.startsWith("/api/sportMovements/tracking/stream")) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);
app.use(express.json({ limit: "3mb" }));
app.use(express.urlencoded({ extended: true, limit: "3mb" }));
app.use(mongoSanitizeMiddleware);

ensureAvatarsDirSync();
ensureCarFineProvesDirSync();
ensureShipFineProvesDirSync();
ensurePersonalFineProvesDirSync();
ensureInspectionPdfsDirSync();
ensureSeafarerLinkIdentityDirSync();
ensureVesselAdminProofDirSync();
ensureUnitProcedimientosDirSync();

app.use("/api/users", usersRouter);
app.use("/api/sessions", sessionsRouter);
app.use("/api/carFines", carFinesRouter);
app.use("/api/shipFines", shipFinesRouter);
app.use("/api/personalFines", personalFinesRouter);
app.use("/api/tokens", tokensRouter);
app.use("/api/unit-files", unitFilesRouter);
app.use("/api/units", unitsRouter);
app.use("/api/vessels", vesselsRouter);
app.use("/api/vesselInspections", vesselInspectionsRouter);
app.use("/api/seafarers", seafarersRouter);
app.use("/api/licences", licencesRouter);
app.use("/api/titles", titlesRouter);
app.use("/api/sportMovements", sportMovementsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/ais", aisRouter);
app.use("/api/skylight", skylightRouter);
app.use("/api/fiuIuu", fiuIuuRouter);
app.use("/api/gfw", gfwRouter);
app.use("/api/hc", hcRouter);
app.use("/api/sar", sarRouter);
app.use("/api/wind", windRouter);
app.use("/api/currents", currentsRouter);
app.use("/api/waves", wavesRouter);
app.use("/api/bathymetry", bathymetryRouter);
app.use("/api/maritimeBoundaries", maritimeBoundariesRouter);
app.use("/api/mapMarkers", mapMarkersRouter);
app.use("/api/mapZones", mapZonesRouter);
app.use("/api/mapMeasurements", mapMeasurementsRouter);
app.use("/api/seafarer-links", seafarerLinksRouter);
app.use("/api/borderPatrols", borderPatrolsRouter);
app.use("/api/borderPatrolTypes", borderPatrolTypesRouter);
app.use("/api/files", filesRouter);
app.use("/api/custody", custodyRouter);
app.use("/api/originData", originDataRouter);
app.use("/api/evidence-packages", evidencePackagesRouter);

warmAisBridge();
startNmeaReceiver();
startTrackingMonitor();

if (isHcSimEnabled()) {
  getHcStatus()
    .then((s) => {
      logger.info(
        `HC sim: habilitado · worker=${s.workerOk ? "ok" : "no responde"} (${s.url})`
      );
    })
    .catch(() => {
      logger.warning("HC sim: habilitado pero no se pudo consultar el worker.");
    });
} else {
  logger.info("HC sim: deshabilitado (HC_SIM_ENABLED)");
}

if (isSarSimEnabled()) {
  getSarStatus()
    .then((s) => {
      logger.info(
        `SAR sim: habilitado · worker=${s.workerOk ? "ok" : "no responde"} (${s.url})`
      );
    })
    .catch(() => {
      logger.warning("SAR sim: habilitado pero no se pudo consultar el worker.");
    });
} else {
  logger.info("SAR sim: deshabilitado (SAR_SIM_ENABLED)");
}


app.use((req, res, next) => {
  const pathname = String(req.path || "");
  if (
    pathname === "/files/units" ||
    pathname.startsWith("/files/units/")
  ) {
    return res
      .status(404)
      .type("text/plain")
      .send("Not found");
  }
  return next();
});

if (hasSpaBuild) {
  app.use(express.static(CLIENT_DIST));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api")) {
      return next();
    }
    /* Si falta el build (no hay /assets/*.js), express.static no sirve el archivo y
       este fallback enviaba index.html → el navegador esperaba JS y recibía HTML (MIME). */
    if (
      req.path.startsWith("/assets/") ||
      /\.(?:js|mjs|css|map)$/i.test(req.path)
    ) {
      return res
        .status(404)
        .type("text/plain")
        .send(
          "Recurso estático no encontrado. Genere el front: cd SICEN-front && npm run build"
        );
    }
    res.sendFile(CLIENT_INDEX, (err) => {
      if (err) {
        logger.error(`Error al servir SPA: ${err.message}`);
        return res
          .status(503)
          .type("text/plain")
          .send(
            "La aplicación no está disponible. Genere el front: cd SICEN-front && npm run build"
          );
      }
    });
  });
}

app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ ok: false, msg: "Recurso no encontrado." });
  }
  return res.status(404).json({
    ok: false,
    msg:
      "Sin SPA en /public. Generá el front: cd SICEN-front && npm run build (o npm run build:client desde SICEN-back).",
  });
});

/* Sentry error handler: después de las rutas, antes del handler propio. */
registerSentryExpressErrorHandler(app);

app.use(globalErrorHandler);
