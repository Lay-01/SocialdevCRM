import { getClient, throwDatabaseError } from "./db-mapping.js";
import { getProject, mapProject } from "./projects.service.js";
import { derivePaymentStatus } from "./financial.service.js";

export async function listPayments(projectId) {
  const client = getClient();
  let query = client.from("payments").select("*").order("payment_date", { ascending: false });
  if (projectId) {
    query = query.eq("project_id", projectId);
  }

  const { data, error } = await query;
  if (error) throwDatabaseError(error, "listPayments");

  return (data || []).map((p) => ({
    id: p.id,
    projectId: p.project_id,
    clientId: p.client_id,
    amount: Number(p.amount),
    paymentDate: p.payment_date,
    paymentMethod: p.payment_method,
    referenceId: p.reference_id || "",
    notes: p.notes || "",
    createdAt: p.created_at,
  }));
}

export async function addPayment({ projectId, amount, paymentDate, paymentMethod, referenceId, notes }) {
  const client = getClient();
  const project = await getProject(projectId);
  if (!project) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  const numAmount = Number(amount);
  if (Number.isNaN(numAmount) || numAmount <= 0) {
    throw Object.assign(new Error("Payment amount must be greater than 0"), { statusCode: 422 });
  }

  const { data, error } = await client
    .from("payments")
    .insert({
      project_id: projectId,
      client_id: project.clientId || null,
      amount: numAmount,
      payment_date: paymentDate || new Date().toISOString(),
      payment_method: paymentMethod || "upi",
      reference_id: referenceId || "",
      notes: notes || "",
    })
    .select("*")
    .single();

  if (error) throwDatabaseError(error, "addPayment");

  // Recalculate project totals & payment status
  const allPayments = await listPayments(projectId);
  const totalPaid = allPayments.reduce((sum, p) => sum + p.amount, 0);
  const newPaymentStatus = derivePaymentStatus(project.finalAgreedPrice, totalPaid, project.deadline);

  await client
    .from("projects")
    .update({ payment_status: newPaymentStatus })
    .eq("id", projectId);

  await client.from("activities").insert({
    project_id: projectId,
    client_id: project.clientId || null,
    lead_id: project.leadId || null,
    message: `Payment of ₹${numAmount.toLocaleString()} received via ${paymentMethod || "UPI"}`,
  });

  return getProject(projectId);
}

export default { listPayments, addPayment };
