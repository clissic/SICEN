import { Router } from "express";
import { originDataController } from "../controllers/originData.controller.js";
import { adminGuarded } from "../middlewares/authChains.js";

export const originDataRouter = Router();

originDataRouter.get(
  "/ais",
  ...adminGuarded,
  originDataController.listAisByMmsi
);

originDataRouter.post(
  "/pin",
  ...adminGuarded,
  originDataController.pin
);

originDataRouter.post(
  "/unpin",
  ...adminGuarded,
  originDataController.unpin
);

originDataRouter.get(
  "/simulations/:jobId",
  ...adminGuarded,
  originDataController.getSimulation
);
