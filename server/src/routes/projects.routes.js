import { Router } from "express";
import projectsController from "../controllers/projects.controller.js";
import { requirePermission } from "../middleware/permission.js";

const router = Router();

router.get("/", requirePermission("projects", "read"), projectsController.listProjects);
router.get("/:id", requirePermission("projects", "read"), projectsController.getProject);
router.post("/", requirePermission("projects", "write"), projectsController.createProject);
router.patch("/:id", requirePermission("projects", "write"), projectsController.updateProject);
router.post("/:id/approve", requirePermission("projects", "write"), projectsController.approveProject);
router.post("/:id/reject", requirePermission("projects", "write"), projectsController.rejectProject);
router.post("/:id/status", requirePermission("projects", "write"), projectsController.updateProjectStatus);
router.delete("/:id", requirePermission("projects", "delete"), projectsController.deleteProject);

export default router;