import { getClient, throwDatabaseError } from "./db-mapping.js";
import { getProject } from "./projects.service.js";

export async function listExpenses(projectId) {
  const client = getClient();
  let query = client.from("expenses").select("*").order("expense_date", { ascending: false });
  if (projectId) {
    query = query.eq("project_id", projectId);
  }

  const { data, error } = await query;
  if (error) throwDatabaseError(error, "listExpenses");

  return (data || []).map((e) => ({
    id: e.id,
    projectId: e.project_id,
    clientId: e.client_id,
    category: e.category || "general",
    description: e.description || "",
    amount: Number(e.amount),
    expenseDate: e.expense_date,
    paymentMethod: e.payment_method || "",
    notes: e.notes || "",
    createdAt: e.created_at,
  }));
}

export async function addExpense({ projectId, category, description, amount, expenseDate, paymentMethod, notes }) {
  const client = getClient();
  const project = await getProject(projectId);
  if (!project) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  const numAmount = Number(amount);
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    throw Object.assign(new Error("Expense amount must be greater than 0"), { statusCode: 422 });
  }

  const { data, error } = await client
    .from("expenses")
    .insert({
      project_id: projectId,
      client_id: project.clientId || null,
      category: category || "general",
      description: description || "",
      amount: numAmount,
      expense_date: expenseDate || new Date().toISOString(),
      payment_method: paymentMethod || "",
      notes: notes || "",
    })
    .select("*")
    .single();

  if (error) throwDatabaseError(error, "addExpense");

  // Recalculate project total expenses
  const allExpenses = await listExpenses(projectId);
  const totalExpenses = allExpenses.reduce((sum, e) => sum + e.amount, 0);

  await client
    .from("projects")
    .update({ expenses: totalExpenses })
    .eq("id", projectId);

  await client.from("activities").insert({
    project_id: projectId,
    client_id: project.clientId || null,
    lead_id: project.leadId || null,
    message: `Expense of ₹${numAmount.toLocaleString()} recorded (${description || category})`,
  });

  return getProject(projectId);
}

export default { listExpenses, addExpense };
