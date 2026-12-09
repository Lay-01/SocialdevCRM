import { Router } from "express";
import assistantController from "../controllers/assistant.controller.js";
import { asyncHandler } from "../middleware/validate.js";
import { rateLimit } from "../middleware/rateLimit.js";

const router = Router();

// Read-only assistant insights. Auth is applied globally in routes/index.js.
// Rate limited to 30 requests/minute per client.
router.get(
  "/insights",
  rateLimit({ windowMs: 60_000, max: 30 }),
  asyncHandler(assistantController.getInsights)
);

export default router;