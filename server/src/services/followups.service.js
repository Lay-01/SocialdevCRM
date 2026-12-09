import { getClient, throwDatabaseError } from "./db-mapping.js";

function getLocalDateStr(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function mapFollowUp(row) {
  const lead = row.leads
    ? {
        id: row.leads.id,
        businessName: row.leads.business_name,
        contactPerson: row.leads.contact_person,
        phone: row.leads.phone,
        status: row.leads.status,
        service: row.leads.service,
      }
    : null;

  const client = row.clients
    ? {
        id: row.clients.id,
        // Existing deployments can have the legacy clients table, which does
        // not expose the newer profile columns through this relationship.
        businessName: row.clients.business_name ?? row.clients.project_name ?? "",
        contactPerson: row.clients.contact_person ?? "",
        phone: row.clients.phone ?? "",
      }
    : null;

  const project = row.projects
    ? {
        id: row.projects.id,
        projectName: row.projects.project_name,
        businessName: row.projects.business_name,
        approvalStatus: row.projects.approval_status,
        projectStatus: row.projects.project_status,
      }
    : null;

  const todayStr = getLocalDateStr(new Date());
  const itemDateStr = getLocalDateStr(row.at);
  let computedStatus = "upcoming";
  if (row.completed) {
    computedStatus = "completed";
  } else if (row.status === "cancelled") {
    computedStatus = "cancelled";
  } else if (itemDateStr < todayStr) {
    computedStatus = "overdue";
  } else if (itemDateStr === todayStr) {
    computedStatus = "due_today";
  }

  return {
    id: row.id,
    leadId: row.lead_id,
    clientId: row.client_id,
    projectId: row.project_id,
    at: row.at,
    time: row.time || "",
    method: row.method,
    notes: row.notes,
    completed: row.completed,
    completedAt: row.completed_at,
    status: computedStatus,
    createdAt: row.created_at,
    lead,
    client,
    project,
  };
}

/** Buckets follow-ups into overdue / today / upcoming / completed / cancelled. */
export async function listFollowUps() {
  const client = getClient();
  const { data, error } = await client
    .from("follow_ups")
    .select("*, leads(id, business_name, contact_person, phone, status, service), clients(id), projects(id, project_name, business_name, approval_status, project_status)")
    .order("at", { ascending: true });

  if (error) throwDatabaseError(error, "listFollowUps");

  const mapped = (data || []).map(mapFollowUp);
  
  const overdue = mapped.filter((item) => item.status === "overdue");
  const today = mapped.filter((item) => item.status === "due_today");
  const upcoming = mapped.filter((item) => item.status === "upcoming");
  const completed = mapped.filter((item) => item.status === "completed");
  const cancelled = mapped.filter((item) => item.status === "cancelled");

  return { overdue, today, upcoming, completed, cancelled, all: mapped };
}

export async function completeFollowUp(followUpId) {
  const client = getClient();
  const { data, error } = await client
    .from("follow_ups")
    .update({ completed: true, completed_at: new Date().toISOString() })
    .eq("id", followUpId)
    .select("*, leads(id, business_name), clients(id), projects(id, project_name)")
    .maybeSingle();

  if (error) throwDatabaseError(error, "completeFollowUp");
  if (!data) throw Object.assign(new Error("Follow-up not found"), { statusCode: 404 });

  if (data.lead_id) {
    await logActivity(data.lead_id, null, null, `Follow-up completed${data.notes ? ` (${data.notes})` : ""}`);
  }
  return mapFollowUp(data);
}

export async function updateFollowUp(id, payload) {
  const client = getClient();
  const updateData = {};
  if (payload.at) updateData.at = new Date(payload.at).toISOString();
  if (payload.time !== undefined) updateData.time = payload.time;
  if (payload.method) updateData.method = payload.method;
  if (payload.notes !== undefined) updateData.notes = payload.notes;
  if (payload.status) updateData.status = payload.status;
  if (payload.completed !== undefined) {
    updateData.completed = payload.completed;
    if (payload.completed) updateData.completed_at = new Date().toISOString();
  }

  const { data, error } = await client
    .from("follow_ups")
    .update(updateData)
    .eq("id", id)
    .select("*, leads(id, business_name), clients(id), projects(id, project_name)")
    .maybeSingle();

  if (error) throwDatabaseError(error, "updateFollowUp");
  if (!data) throw Object.assign(new Error("Follow-up not found"), { statusCode: 404 });

  return mapFollowUp(data);
}

export async function scheduleFollowUp({ leadId, clientId, projectId, at, time, method, notes }) {
  const client = getClient();

  const { data, error } = await client
    .from("follow_ups")
    .insert({
      lead_id: leadId || null,
      client_id: clientId || null,
      project_id: projectId || null,
      at: new Date(at).toISOString(),
      time: time || "",
      method: method || "call",
      notes: notes?.trim() ?? "",
      completed: false,
    })
    .select("*, leads(id, business_name, contact_person, phone, status, service), clients(id), projects(id, project_name, business_name)")
    .single();

  if (error) throwDatabaseError(error, "scheduleFollowUp");

  const formattedDate = new Date(at).toLocaleDateString();
  const msg = `Follow-up scheduled for ${formattedDate}${time ? ` at ${time}` : ""}`;
  if (leadId) await logActivity(leadId, null, null, msg);
  if (clientId) await logActivity(null, clientId, null, msg);
  if (projectId) await logActivity(null, null, projectId, msg);

  return mapFollowUp(data);
}

export async function deleteFollowUp(id) {
  const client = getClient();
  const { error } = await client.from("follow_ups").delete().eq("id", id);
  if (error) throwDatabaseError(error, "deleteFollowUp");
  return { success: true };
}

async function logActivity(leadId, clientId, projectId, message) {
  const client = getClient();
  const { error } = await client.from("activities").insert({
    lead_id: leadId || null,
    client_id: clientId || null,
    project_id: projectId || null,
    message,
  });
  if (error) throwDatabaseError(error, "logActivity");
}

export default { listFollowUps, completeFollowUp, scheduleFollowUp, updateFollowUp, deleteFollowUp };
