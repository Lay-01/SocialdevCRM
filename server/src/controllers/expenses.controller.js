import expensesService from "../services/expenses.service.js";

export async function listExpenses(req, res, next) {
  try {
    const items = await expensesService.listExpenses(req.query.projectId);
    res.json(items);
  } catch (error) {
    next(error);
  }
}

export async function addExpense(req, res, next) {
  try {
    const item = await expensesService.addExpense(req.body);
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
}

export default { listExpenses, addExpense };
