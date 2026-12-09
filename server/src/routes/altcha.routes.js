import { Router } from "express";
import altchaController from "../controllers/altcha.controller.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

router.get(
  "/challenge",
  rateLimit({ windowMs: 60_000, max: 30 }),
  altchaController.challenge
);

export default router;
