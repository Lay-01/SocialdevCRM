import { Router } from "express";
import leadsController from "../controllers/leads.controller.js";
import {
  listLeadsQuerySchema,
  createLeadSchema,
  updateLeadStatusSchema,
  addNoteSchema,
} from "../validators/index.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/validate.js";
import { requirePermission } from "../middleware/permission.js";

const router = Router();

router.get(
  "/",
  requirePermission("leads", "read"),
  validate(listLeadsQuerySchema, "query"),
  asyncHandler(leadsController.list)
);
router.post(
  "/",
  requirePermission("leads", "write"),
  validate(createLeadSchema),
  asyncHandler(leadsController.create)
);
router.get(
  "/:id",
  requirePermission("leads", "read"),
  asyncHandler(leadsController.get)
);
router.patch(
  "/:id/status",
  requirePermission("leads", "write"),
  validate(updateLeadStatusSchema),
  asyncHandler(leadsController.updateStatus)
);
router.post(
  "/:id/notes",
  requirePermission("leads", "write"),
  validate(addNoteSchema),
  asyncHandler(leadsController.addNote)
);
router.delete(
  "/:id",
  requirePermission("leads", "delete"),
  asyncHandler(leadsController.remove)
);

export default router;