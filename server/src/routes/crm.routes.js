import { Router } from "express";
import crmController from "../controllers/crm.controller.js";
import { updateClientSchema, analyticsQuerySchema } from "../validators/index.js";
import { validate, asyncHandler } from "../middleware/validate.js";
import { requirePermission, requireOwner } from "../middleware/permission.js";

const router = Router();

// Clients (won leads):
router.get("/clients", requirePermission("clients", "read"), asyncHandler(crmController.list));
router.patch(
  "/clients/:id",
  requirePermission("clients", "write"),
  validate(updateClientSchema),
  asyncHandler(crmController.update)
);

// Finance summary over all clients:
router.get("/finance", requirePermission("finance", "read"), asyncHandler(crmController.finance));

// Dashboard + analytics metrics:
router.get("/dashboard/metrics", asyncHandler(crmController.dashboard));
router.get(
  "/analytics",
  requirePermission("analytics", "read"),
  validate(analyticsQuerySchema, "query"),
  asyncHandler(crmController.analytics)
);
// Reset all data (owner only):
router.post("/crm/reset", requireOwner, asyncHandler(crmController.resetAll));

export default router;