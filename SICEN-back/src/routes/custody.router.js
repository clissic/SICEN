import { Router } from "express";
import { custodyController } from "../controllers/custody.controller.js";
import { adminGuarded } from "../middlewares/authChains.js";

export const custodyRouter = Router();

custodyRouter.get(
  "/verify",
  ...adminGuarded,
  custodyController.verifyChain
);

custodyRouter.get(
  "/entity/:entityType/:entityId",
  ...adminGuarded,
  custodyController.getEntityHistory
);
