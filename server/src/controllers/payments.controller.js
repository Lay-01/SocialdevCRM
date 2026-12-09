import paymentsService from "../services/payments.service.js";

export async function listPayments(req, res, next) {
  try {
    const items = await paymentsService.listPayments(req.query.projectId);
    res.json(items);
  } catch (error) {
    next(error);
  }
}

export async function addPayment(req, res, next) {
  try {
    const item = await paymentsService.addPayment(req.body);
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
}

export default { listPayments, addPayment };
