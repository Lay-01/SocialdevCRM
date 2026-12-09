import { Router } from "express";
import paymentsController from "../controllers/payments.controller.js";
import { requirePermission } from "../middleware/permission.js";

const router = Router();

router.get("/", requirePermission("payments", "read"), paymentsController.listPayments);
router.post("/", requirePermission("payments", "write"), paymentsController.addPayment);

export default router;