import express from "express";
import { sessionsController } from "../controllers/sessions.controller.js";
import { checkAdmin, checkLogin, optionalJwt } from "../middlewares/auth.js";
import { loginOnly } from "../middlewares/authChains.js";
import { mfaVerifyRateLimit } from "../middlewares/mfaRateLimit.js";
import { loginRateLimiter } from "../middlewares/rateLimiting.js";

export const sessionsRouter = express.Router();

sessionsRouter.get("/me", optionalJwt, sessionsController.me);

sessionsRouter.post(
  "/signup",
  checkLogin,
  checkAdmin,
  sessionsController.signup
);

sessionsRouter.post("/login", loginRateLimiter, sessionsController.login);

sessionsRouter.post("/logout", optionalJwt, sessionsController.logout);

sessionsRouter.post("/logout-all", ...loginOnly, sessionsController.logoutAll);

sessionsRouter.post("/mfa/enroll", sessionsController.mfaEnroll);
sessionsRouter.post(
  "/mfa/verify",
  mfaVerifyRateLimit,
  sessionsController.mfaVerify
);
sessionsRouter.post("/mfa/disable", ...loginOnly, sessionsController.mfaDisable);
