import { Router } from "express";
import expensesController from "../controllers/expenses.controller.js";
import { requirePermission } from "../middleware/permission.js";

const router = Router();

router.get("/", requirePermission("expenses", "read"), expensesController.listExpenses);
router.post("/", requirePermission("expenses", "write"), expensesController.addExpense);

export default router;