import { Router } from "express";
import authController from "../controllers/auth.controller.js";
import { loginSchema, forgotPasswordSchema, resetPasswordSchema } from "../validators/index.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { loginThrottleMiddleware } from "../middleware/login-throttle.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { sessionTimeoutMiddleware } from "../middleware/session-timeout.js";

const router = Router();

// Public auth endpoints:
router.get(
  "/captcha",
  rateLimit({ windowMs: 60_000, max: 30 }),
  authController.getCaptcha
);
router.post(
  "/login",
  rateLimit({ windowMs: 15 * 60_000, max: 30 }),
  validate(loginSchema),
  loginThrottleMiddleware,
  authController.login
);
router.post(
  "/forgot-password",
  rateLimit({ windowMs: 60 * 60_000, max: 5 }),
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  "/reset-password",
  rateLimit({ windowMs: 60 * 60_000, max: 10 }),
  validate(resetPasswordSchema),
  authController.resetPassword
);

// Protected auth endpoints:
router.post(
  "/change-password",
  requireAuth,
  sessionTimeoutMiddleware,
  rateLimit({ windowMs: 15 * 60_000, max: 10 }),
  authController.changePassword
);
router.post("/keepalive", requireAuth, sessionTimeoutMiddleware, authController.keepalive);
router.post("/logout", requireAuth, authController.logout);

export default router;
