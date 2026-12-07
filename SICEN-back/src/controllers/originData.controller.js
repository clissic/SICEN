import {
  getSimulationRun,
  listAisRawByMmsi,
  pinOriginRecords,
  unpinOriginRecords,
} from "../services/originData.service.js";
import { logger } from "../utils/logger.js";

function handleError(res, error, fallback) {
  const status = Number(error?.status) || 500;
  if (status >= 500) {
    logger.error("originData: " + (error?.message || error));
  }
  return res.status(status).json({
    ok: false,
    msg: error?.status ? error.message : fallback,
  });
}

export const originDataController = {
  async listAisByMmsi(req, res) {
    try {
      const result = await listAisRawByMmsi({
        mmsi: req.query?.mmsi,
        from: req.query?.from,
        to: req.query?.to,
        limit: req.query?.limit,
      });
      return res.status(200).json({ ok: true, ...result });
    } catch (error) {
      return handleError(
        res,
        error,
        "No se pudieron listar los mensajes AIS."
      );
    }
  },

  async pin(req, res) {
    try {
      const result = await pinOriginRecords({
        kind: req.body?.kind,
        ids: req.body?.ids,
        mmsi: req.body?.mmsi,
        from: req.body?.from,
        to: req.body?.to,
        label: req.body?.label,
        user: req.user,
      });
      return res.status(200).json({
        ok: true,
        msg: "Datos fijados: el TTL no los borrará.",
        ...result,
      });
    } catch (error) {
      return handleError(res, error, "No se pudieron fijar los datos.");
    }
  },

  async unpin(req, res) {
    try {
      const result = await unpinOriginRecords({
        kind: req.body?.kind,
        ids: req.body?.ids,
        user: req.user,
      });
      return res.status(200).json({
        ok: true,
        msg: "Fijación removida.",
        ...result,
      });
    } catch (error) {
      return handleError(res, error, "No se pudo quitar la fijación.");
    }
  },

  async getSimulation(req, res) {
    try {
      const result = await getSimulationRun(req.params.jobId);
      return res.status(200).json({ ok: true, ...result });
    } catch (error) {
      return handleError(
        res,
        error,
        "No se pudo obtener la corrida de simulación."
      );
    }
  },
};
