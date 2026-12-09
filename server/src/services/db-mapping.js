import getClientDefault from "../config/supabase.js";
import { pendingAmount, realizedProfitAmount } from "./financial.service.js";

/**
 * Row ⇄ API-shape mappers. The frontend contract stays camelCase
 (mirrors client/src/services/mock shapes); Postgres columns are snake_case.
 */

const LEAD_COLUMNS = `
  id, business_name, contact_person, phone, email, website, location,
  service, source, budget, status, priority, next_follow_up_at,
  lost_reason, lost_notes, created_at
`;

export function mapLead(row, activities = []) {
  if (!row) return null;
  return {
    id: row.id,
    businessName: row.business_name,
    contactPerson: row.contact_person,
    phone: row.phone,
    email: row.email,
    website: row.website,
    location: row.location,
    service: row.service,
    source: row.source,
    budget: Number(row.budget ?? 0),
    status: row.status,
    priority: row.priority,
    nextFollowUpAt: row.next_follow_up_at,
    lostReason: row.lost_reason,
    lostNotes: row.lost_notes,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    activities: activities.map((activity) => ({
      id: activity.id,
      leadId: activity.lead_id ?? activity.leadId,
      message: activity.message,
      at: activity.created_at ?? activity.at,
    })),
  };
}

export function mapLeadSimple(row) {
  if (!row) return null;
  return {
    id: row.id,
    businessName: row.business_name,
    contactPerson: row.contact_person,
    service: row.service,
    source: row.source,
    status: row.status,
    budget: Number(row.budget ?? 0),
    createdAt: row.created_at,
  };
}

export function mapClient(row) {
  if (!row) return null;
  const value = Number(row.value ?? 0);
  const received = Number(row.received ?? 0);
  const expenses = Number(row.expenses ?? 0);
  return {
    id: row.id,
    leadId: row.lead_id,
    projectName: row.project_name,
    startDate: row.start_date,
    deadline: row.deadline,
    value,
    received,
    expenses,
    paymentStatus: row.payment_status,
    projectStatus: row.project_status,
    // Derived financials come exclusively from the financial service:
    pending: pendingAmount(value, received),
    profit: realizedProfitAmount(received, expenses),
    lead: row.leads ? mapLead(row.leads) : row.lead ? mapLead(row.lead) : null,
  };
}

/** Throws a consistent error for Supabase failures. */
export function throwDatabaseError(error, operation) {
  throw Object.assign(new Error(`Database error during ${operation}: ${error.message}`), {
    statusCode: 502,
    code: "DATABASE_ERROR",
  });
}

export { getClientDefault as getClient, LEAD_COLUMNS };
