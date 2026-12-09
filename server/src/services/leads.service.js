import { getClient, LEAD_COLUMNS, mapLead, throwDatabaseError } from "./db-mapping.js";

const SORT_COLUMNS = {
  createdAt: "created_at",
  businessName: "business_name",
  budget: "budget",
  status: "status",
  nextFollowUpAt: "next_follow_up_at",
};

function notFound() {
  return Object.assign(new Error("Lead not found"), { statusCode: 404 });
}

/** Escapes PostgREST `or=` pattern metacharacters in user search input. */
function sanitizeTerm(term) {
  return term.replace(/[(),*]/g, " ").trim();
}

export async function listLeads({ search, status, page, pageSize, sortBy, sortDir }) {
  const client = getClient();
  const from = (page - 1) * pageSize;

  let query = client
    .from("leads")
    .select(LEAD_COLUMNS, { count: "exact" })
    .order(SORT_COLUMNS[sortBy] ?? SORT_COLUMNS.createdAt, { ascending: sortDir === "asc" })
    .range(from, from + pageSize - 1);

  if (status && status !== "all") query = query.eq("status", status);

  const term = sanitizeTerm(search ?? "");
  if (term) {
    const pattern = `%${term}%`;
    query = query.or(
      [
        `business_name.ilike.${pattern}`,
        `contact_person.ilike.${pattern}`,
        `email.ilike.${pattern}`,
        `location.ilike.${pattern}`,
      ].join(",")
    );
  }

  const { data, error, count } = await query;
  if (error) throwDatabaseError(error, "listLeads");

  return { items: data.map((row) => mapLead(row)), total: count ?? 0, page, pageSize };
}

export async function getLead(id) {
  const client = getClient();
  const { data, error } = await client
    .from("leads")
    .select(`${LEAD_COLUMNS}, activities(id, lead_id, message, created_at)`)
    .eq("id", id)
    .maybeSingle();

  if (error) throwDatabaseError(error, "getLead");
  if (!data) throw notFound();

  return mapLead(data, [...(data.activities ?? [])].sort((a, b) =>
    new Date(b.created_at) - new Date(a.created_at)
  ));
}

async function logActivity(leadId, message) {
  const client = getClient();
  const { error } = await client.from("activities").insert({ lead_id: leadId, message });
  if (error) throwDatabaseError(error, "logActivity");
}

function leadToRow(input) {
  return {
    business_name: input.businessName,
    contact_person: input.contactPerson,
    phone: input.phone,
    email: input.email,
    website: input.website,
    location: input.location,
    service: input.service,
    source: input.source,
    budget: input.budget,
    priority: input.priority,
    next_follow_up_at: input.nextFollowUpAt ?? null,
  };
}

export async function createLead(input) {
  const client = getClient();
  const { data, error } = await client
    .from("leads")
    .insert(leadToRow(input))
    .select(LEAD_COLUMNS)
    .single();

  if (error) throwDatabaseError(error, "createLead");
  await logActivity(
    data.id,
    input.notes ? `Lead created — ${input.notes}` : "Lead created"
  );
  return getLead(data.id);
}

/**
 * Status transitions carry business rules:
 * Lost ⇒ reason required (validated upstream).
 * Won ⇒ a client record is auto-created once (idempotent).
 */
export async function updateLeadStatus(id, { status, lostReason, lostNotes, projectName, projectValue, startDate, deadline }) {
  const existing = await getLead(id);

  const updates = { status };
  if (status === "lost") {
    updates.lost_reason = lostReason;
    updates.lost_notes = lostNotes ?? null;
  }

  const client = getClient();
  const { error } = await client.from("leads").update(updates).eq("id", id);
  if (error) throwDatabaseError(error, "updateLeadStatus");

  if (status === "lost") {
    await logActivity(id, `Marked lost — ${lostReason.replaceAll("_", " ")}`);
  }

  if (status === "won" && !existing.status.startsWith("won")) {
    const alreadyClient = await findClientIdByLead(id);
    if (!alreadyClient) {
      const { error: insertError } = await client.from("clients").insert({
        lead_id: id,
        project_name: projectName || `${existing.businessName} — Project`,
        start_date: startDate ?? new Date().toISOString(),
        deadline: deadline ?? null,
        value: projectValue ?? existing.budget,
      });
      if (insertError) throwDatabaseError(insertError, "createClientFromWonLead");
    }
    await logActivity(id, "Deal won 🎉 — converted to client");
  }

  if (status === "follow_up") {
    const { error: followUpError } = await client.from("follow_ups").insert({
      lead_id: id,
      at: new Date().toISOString(),
      method: "call",
      notes: "Auto-created — lead marked for follow-up",
      completed: false,
    });
    if (followUpError) throwDatabaseError(followUpError, "createFollowUpFromLead");
    await logActivity(id, "Follow-up added to the follow-up pipeline");
  }

  if (!["lost", "won"].includes(status)) {
    await logActivity(id, `Status changed to ${status.replaceAll("_", " ")}`);
  }

  return getLead(id);
}

export async function addNoteToLead(id, message) {
  await getLead(id); // 404 when missing
  await logActivity(id, message);
  return getLead(id);
}

async function findClientIdByLead(leadId) {
  const client = getClient();
  const { data } = await client
    .from("clients")
    .select("id")
    .eq("lead_id", leadId)
    .maybeSingle();
  return data?.id ?? null;
}

export async function deleteLead(id) {
  const client = getClient();
  const { error } = await client.from("leads").delete().eq("id", id);
  if (error) throwDatabaseError(error, "deleteLead");
  return { success: true };
}

export default { listLeads, getLead, createLead, updateLeadStatus, addNoteToLead, deleteLead };
