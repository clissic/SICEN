import { Router } from "express";
import { adminGuarded } from "../middlewares/authChains.js";
import { evidencePackageRateLimiter } from "../middlewares/rateLimiting.js";
import {
  evidencePackageUpload,
  evidencePackagesController,
} from "../controllers/evidencePackages.controller.js";

export const evidencePackagesRouter = Router();

evidencePackagesRouter.get(
  "/public-key",
  ...adminGuarded,
  evidencePackagesController.getPublicKey
);

evidencePackagesRouter.post(
  "/verify",
  ...adminGuarded,
  evidencePackageRateLimiter,
  (req, res, next) => {
    evidencePackageUpload.single("package")(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          ok: false,
          msg: error.message || "No se pudo recibir el archivo.",
        });
      }
      return next();
    });
  },
  evidencePackagesController.verify
);

evidencePackagesRouter.get(
  "/:packageId/download",
  ...adminGuarded,
  evidencePackagesController.download
);

evidencePackagesRouter.post(
  "/:entityType/:entityId",
  ...adminGuarded,
  evidencePackageRateLimiter,
  evidencePackagesController.generate
);
