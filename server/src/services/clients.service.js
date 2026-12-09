import { getClient, throwDatabaseError } from "./db-mapping.js";
import { calculateClientFinancials } from "./financial.service.js";
import { mapProject } from "./projects.service.js";

export function mapClientRow(row) {
  const projects = (row.projects || []).map(mapProject);
  const financials = calculateClientFinancials(projects);

  return {
    id: row.id,
    leadId: row.lead_id || null,
    businessName: row.business_name || row.leads?.business_name || "Client Business",
    contactPerson: row.contact_person || row.leads?.contact_person || "",
    phone: row.phone || row.leads?.phone || "",
    email: row.email || row.leads?.email || "",
    website: row.website || row.leads?.website || "",
    location: row.location || row.leads?.location || "",
    notes: row.notes || "",
    createdAt: row.created_at,
    lead: row.leads
      ? {
          id: row.leads.id,
          businessName: row.leads.business_name,
          contactPerson: row.leads.contact_person,
          email: row.leads.email,
          phone: row.leads.phone,
          location: row.leads.location,
          service: row.leads.service,
          source: row.leads.source,
        }
      : null,
    projects,
    financials,
    // Shorthand derived financials for client table compatibility
    totalProjectValue: financials.totalProjectValue,
    totalAmountPaid: financials.totalAmountPaid,
    totalPending: financials.totalPending,
    totalExpenses: financials.totalExpenses,
    expectedProfit: financials.expectedProfit,
    realizedProfit: financials.realizedProfit,
  };
}

export async function listClients() {
  const client = getClient();
  const { data, error } = await client
    .from("clients")
    .select("*, leads(*), projects(*, payments(*), expenses_list:expenses(*))")
    .order("created_at", { ascending: false });

  if (error) throwDatabaseError(error, "listClients");
  return (data || []).map(mapClientRow);
}

export async function getClientProfile(id) {
  const client = getClient();
  const { data, error } = await client
    .from("clients")
    .select("*, leads(*), projects(*, payments(*), expenses_list:expenses(*)), activities(*), follow_ups(*)")
    .eq("id", id)
    .single();

  if (error) throwDatabaseError(error, "getClientProfile");
  if (!data) throw Object.assign(new Error("Client not found"), { statusCode: 404 });

  return mapClientRow(data);
}

/** Comprehensive finance summary — server-side decimal-safe math. */
export async function getFinanceSummary() {
  const clientList = await listClients();

  const totals = clientList.reduce(
    (acc, client) => ({
      totalValue: acc.totalValue + client.financials.totalProjectValue,
      received: acc.received + client.financials.totalAmountPaid,
      pending: acc.pending + client.financials.totalPending,
      expenses: acc.expenses + client.financials.totalExpenses,
      expectedProfit: acc.expectedProfit + client.financials.expectedProfit,
      realizedProfit: acc.realizedProfit + client.financials.realizedProfit,
    }),
    { totalValue: 0, received: 0, pending: 0, expenses: 0, expectedProfit: 0, realizedProfit: 0 }
  );

  return { totals, clients: clientList };
}

export async function updateClient(id, patch) {
  const client = getClient();
  const row = {};
  if (patch.businessName !== undefined) row.business_name = patch.businessName;
  if (patch.contactPerson !== undefined) row.contact_person = patch.contactPerson;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.email !== undefined) row.email = patch.email;
  if (patch.website !== undefined) row.website = patch.website;
  if (patch.notes !== undefined) row.notes = patch.notes;

  const { data, error } = await client
    .from("clients")
    .update(row)
    .eq("id", id)
    .select("*, leads(*), projects(*, payments(*), expenses_list:expenses(*))")
    .maybeSingle();

  if (error) throwDatabaseError(error, "updateClient");
  if (!data) throw Object.assign(new Error("Client not found"), { statusCode: 404 });

  return mapClientRow(data);
}

export async function resetAllData() {
  const client = getClient();
  await client.from("activities").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("follow_ups").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("expenses").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("payments").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("projects").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("clients").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await client.from("leads").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  return { success: true, message: "All CRM records reset to 0." };
}

export default { listClients, getClientProfile, getFinanceSummary, updateClient, resetAllData };
