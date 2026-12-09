import { Router } from "express";
import followUpsController from "../controllers/followups.controller.js";
import {
  scheduleFollowUpSchema,
  updateFollowUpSchema,
} from "../validators/index.js";
import { validate, asyncHandler } from "../middleware/validate.js";
import { requirePermission } from "../middleware/permission.js";

const router = Router();

router.get("/", requirePermission("follow_ups", "read"), asyncHandler(followUpsController.list));
router.post(
  "/",
  requirePermission("follow_ups", "write"),
  validate(scheduleFollowUpSchema),
  asyncHandler(followUpsController.schedule)
);
router.patch(
  "/:id/complete",
  requirePermission("follow_ups", "write"),
  asyncHandler(followUpsController.complete)
);
router.patch(
  "/:id",
  requirePermission("follow_ups", "write"),
  validate(updateFollowUpSchema),
  asyncHandler(followUpsController.update)
);
router.delete(
  "/:id",
  requirePermission("follow_ups", "delete"),
  asyncHandler(followUpsController.remove)
);

export default router;