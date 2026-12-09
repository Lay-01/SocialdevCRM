import { Router } from "express";
import teamController from "../controllers/team.controller.js";
import {
  createUserSchema,
  updateUserSchema,
  resetUserPasswordSchema,
} from "../validators/index.js";
import { validate, asyncHandler } from "../middleware/validate.js";
import { requireOwner } from "../middleware/permission.js";

const router = Router();

// Any authenticated user may read their own identity + permissions.
router.get("/me", asyncHandler(teamController.me));

// Everything below is owner-only.
router.use(requireOwner);

router.get("/users", asyncHandler(teamController.list));
router.post("/users", validate(createUserSchema), asyncHandler(teamController.create));
router.patch("/users/:id", validate(updateUserSchema), asyncHandler(teamController.update));
router.post(
  "/users/:id/reset-password",
  validate(resetUserPasswordSchema),
  asyncHandler(teamController.resetPassword)
);
router.delete("/users/:id", asyncHandler(teamController.remove));

export default router;