import { getClient, throwDatabaseError } from "./db-mapping.js";
import { calculateProjectFinancials } from "./financial.service.js";

export function mapProject(row) {
  const payments = (row.payments || []).map((p) => ({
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

  const expensesList = (row.expenses_list || row.expenses || []).map((e) => ({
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

  const activities = (row.activities || []).map((activity) => ({
    id: activity.id,
    leadId: activity.lead_id ?? activity.leadId ?? null,
    clientId: activity.client_id ?? activity.clientId ?? null,
    projectId: activity.project_id ?? activity.projectId ?? null,
    message: activity.message,
    at: activity.created_at ?? activity.at,
  }));

  const financials = calculateProjectFinancials({
    finalAgreedPrice: row.final_agreed_price || row.value || 0,
    payments,
    expenses: typeof row.expenses === "number" ? [{ amount: row.expenses }] : expensesList,
    deadline: row.deadline,
  });

  return {
    id: row.id,
    projectName: row.project_name,
    leadId: row.lead_id || null,
    clientId: row.client_id || null,
    businessName: row.business_name || "",
    service: row.service || "other",
    description: row.description || "",
    requirements: row.requirements || "",
    estimatedBudget: Number(row.estimated_budget || 0),
    proposedPrice: Number(row.proposed_price || 0),
    discount: Number(row.discount || 0),
    additionalCharges: Number(row.additional_charges || 0),
    finalAgreedPrice: financials.finalAgreedPrice,
    startDate: row.start_date,
    deadline: row.deadline,
    actualStartDate: row.actual_start_date,
    actualCompletionDate: row.actual_completion_date,
    approvalStatus: row.approval_status || "pending_approval",
    projectStatus: row.project_status || "not_started",
    paymentStatus: financials.paymentStatus,
    rejectionReason: row.rejection_reason || null,
    expenses: financials.totalExpenses,
    notes: row.notes || "",
    createdAt: row.created_at,
    financials,
    payments,
    expensesList,
    activities,
  };
}

export async function listProjects(params = {}) {
  const client = getClient();
  let query = client
    .from("projects")
    .select("*, payments(*), expenses_list:expenses(*)")
    .order("created_at", { ascending: false });

  if (params.approvalStatus && params.approvalStatus !== "all") {
    query = query.eq("approval_status", params.approvalStatus);
  }

  if (params.projectStatus && params.projectStatus !== "all") {
    query = query.eq("project_status", params.projectStatus);
  }

  if (params.paymentStatus && params.paymentStatus !== "all") {
    query = query.eq("payment_status", params.paymentStatus);
  }

  if (params.clientId) {
    query = query.eq("client_id", params.clientId);
  }

  if (params.leadId) {
    query = query.eq("lead_id", params.leadId);
  }

  const { data, error } = await query;
  if (error) throwDatabaseError(error, "listProjects");

  const items = (data || []).map(mapProject);

  // Apply secondary filters
  if (params.section) {
    switch (params.section) {
      case "pending_approval":
        return items.filter((p) => p.approvalStatus === "pending_approval");
      case "approved":
        return items.filter((p) => p.approvalStatus === "approved");
      case "active":
        return items.filter(
          (p) =>
            p.approvalStatus === "approved" &&
            ["not_started", "in_progress", "on_hold"].includes(p.projectStatus)
        );
      case "completed":
        return items.filter((p) => p.projectStatus === "completed");
      case "rejected":
        return items.filter((p) => p.approvalStatus === "rejected");
      case "cancelled":
        return items.filter((p) => p.projectStatus === "cancelled");
      default:
        break;
    }
  }

  return items;
}

export async function getProject(id) {
  const client = getClient();
  const { data, error } = await client
    .from("projects")
    .select("*, payments(*), expenses_list:expenses(*), activities(*), follow_ups(*), notes(*)")
    .eq("id", id)
    .single();

  if (error) throwDatabaseError(error, "getProject");
  if (!data) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  return mapProject(data);
}

export async function createProject(payload) {
  const client = getClient();

  const estimated = Number(payload.estimatedBudget || 0);
  const proposed = Number(payload.proposedPrice || 0);
  const discount = Number(payload.discount || 0);
  const additional = Number(payload.additionalCharges || 0);
  const finalAgreed =
    payload.finalAgreedPrice !== undefined
      ? Number(payload.finalAgreedPrice)
      : Math.max(proposed - discount + additional, 0);

  const { data, error } = await client
    .from("projects")
    .insert({
      project_name: payload.projectName,
      lead_id: payload.leadId || null,
      client_id: payload.clientId || null,
      business_name: payload.businessName || "Client Project",
      service: payload.service || "other",
      description: payload.description || "",
      requirements: payload.requirements || "",
      estimated_budget: estimated,
      proposed_price: proposed,
      discount,
      additional_charges: additional,
      final_agreed_price: finalAgreed,
      start_date: payload.startDate || new Date().toISOString(),
      deadline: payload.deadline || null,
      approval_status: payload.approvalStatus || "pending_approval",
      project_status: payload.projectStatus || "not_started",
      payment_status: "unpaid",
      notes: payload.notes || "",
    })
    .select("*, payments(*), expenses_list:expenses(*)")
    .single();

  if (error) throwDatabaseError(error, "createProject");

  await logProjectActivity(data.id, payload.leadId, payload.clientId, "Project created");
  return mapProject(data);
}

export async function updateProject(id, payload) {
  const client = getClient();

  const updateData = {};
  if (payload.projectName) updateData.project_name = payload.projectName;
  if (payload.service) updateData.service = payload.service;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.requirements !== undefined) updateData.requirements = payload.requirements;
  if (payload.estimatedBudget !== undefined) updateData.estimated_budget = Number(payload.estimatedBudget);
  if (payload.proposedPrice !== undefined) updateData.proposed_price = Number(payload.proposedPrice);
  if (payload.discount !== undefined) updateData.discount = Number(payload.discount);
  if (payload.additionalCharges !== undefined) updateData.additional_charges = Number(payload.additionalCharges);
  if (payload.finalAgreedPrice !== undefined) updateData.final_agreed_price = Number(payload.finalAgreedPrice);
  if (payload.startDate) updateData.start_date = payload.startDate;
  if (payload.deadline) updateData.deadline = payload.deadline;
  if (payload.actualStartDate) updateData.actual_start_date = payload.actualStartDate;
  if (payload.actualCompletionDate) updateData.actual_completion_date = payload.actualCompletionDate;
  if (payload.notes !== undefined) updateData.notes = payload.notes;

  const { data, error } = await client
    .from("projects")
    .update(updateData)
    .eq("id", id)
    .select("*, payments(*), expenses_list:expenses(*)")
    .single();

  if (error) throwDatabaseError(error, "updateProject");
  return mapProject(data);
}

export async function approveProject(id) {
  const client = getClient();
  
  // Get project details first
  const { data: proj, error: fetchErr } = await client.from("projects").select("*").eq("id", id).single();
  if (fetchErr || !proj) throw Object.assign(new Error("Project not found"), { statusCode: 404 });

  let clientId = proj.client_id;
  // If not linked to a client yet but has a lead, ensure a client entity exists
  if (!clientId && proj.lead_id) {
    const { data: existingClient } = await client.from("clients").select("id").eq("lead_id", proj.lead_id).maybeSingle();
    if (existingClient) {
      clientId = existingClient.id;
    } else {
      // Create new client entity from lead info
      const { data: lead } = await client.from("leads").select("*").eq("id", proj.lead_id).single();
      const { data: newClient } = await client
        .from("clients")
        .insert({
          lead_id: proj.lead_id,
          business_name: lead?.business_name || proj.business_name,
          contact_person: lead?.contact_person || "Contact Person",
          phone: lead?.phone || "",
          email: lead?.email || "",
          website: lead?.website || "",
          location: lead?.location || "",
        })
        .select("id")
        .single();
      clientId = newClient?.id;
    }
  }

  const { data, error } = await client
    .from("projects")
    .update({
      approval_status: "approved",
      client_id: clientId,
      actual_start_date: proj.actual_start_date || new Date().toISOString(),
    })
    .eq("id", id)
    .select("*, payments(*), expenses_list:expenses(*)")
    .single();

  if (error) throwDatabaseError(error, "approveProject");
  await logProjectActivity(id, proj.lead_id, clientId, "Project approved 🎉");
  return mapProject(data);
}

export async function rejectProject(id, reason, notes) {
  const client = getClient();
  const { data, error } = await client
    .from("projects")
    .update({
      approval_status: "rejected",
      rejection_reason: reason || "Other",
      notes: notes ? `${notes}` : undefined,
    })
    .eq("id", id)
    .select("*, payments(*), expenses_list:expenses(*)")
    .single();

  if (error) throwDatabaseError(error, "rejectProject");
  await logProjectActivity(id, data.lead_id, data.client_id, `Project rejected (${reason || "No reason given"})`);
  return mapProject(data);
}

export async function updateProjectStatus(id, projectStatus) {
  const client = getClient();
  const updateData = { project_status: projectStatus };
  if (projectStatus === "in_progress" && !updateData.actual_start_date) {
    updateData.actual_start_date = new Date().toISOString();
  }
  if (projectStatus === "completed") {
    updateData.actual_completion_date = new Date().toISOString();
  }

  const { data, error } = await client
    .from("projects")
    .update(updateData)
    .eq("id", id)
    .select("*, payments(*), expenses_list:expenses(*)")
    .single();

  if (error) throwDatabaseError(error, "updateProjectStatus");
  await logProjectActivity(id, data.lead_id, data.client_id, `Project status changed to ${projectStatus}`);
  return mapProject(data);
}

export async function deleteProject(id) {
  const client = getClient();
  const { error } = await client.from("projects").delete().eq("id", id);
  if (error) throwDatabaseError(error, "deleteProject");
  return { success: true, id };
}

async function logProjectActivity(projectId, leadId, clientId, message) {
  const client = getClient();
  await client.from("activities").insert({
    project_id: projectId,
    lead_id: leadId || null,
    client_id: clientId || null,
    message,
  });
}

export default {
  listProjects,
  getProject,
  createProject,
  updateProject,
  approveProject,
  rejectProject,
  updateProjectStatus,
  deleteProject,
};
