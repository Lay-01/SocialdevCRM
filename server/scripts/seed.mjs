/**
 * Seed script — populates Supabase with representative CRM data.
 *
 * Usage:
 *   1. Put SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in server/.env
 *   2. Run the schema first:  server/supabase/schema.sql
 *   3. npm run seed --prefix server
 */
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("[seed] SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in server/.env");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false } });

const daysAgo = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const daysAhead = (n, hour = 11) => daysAgo(-n, hour);

async function seedLead(lead, activities) {
  const { data, error } = await db
    .from("leads")
    .insert({
      business_name: lead.businessName,
      contact_person: lead.contactPerson,
      phone: lead.phone,
      email: lead.email || null,
      website: lead.website || null,
      location: lead.location || null,
      service: lead.service,
      source: lead.source,
      budget: lead.budget,
      status: lead.status,
      priority: lead.priority,
      next_follow_up_at: lead.nextFollowUpAt ?? null,
      lost_reason: lead.lostReason ?? null,
      lost_notes: lead.lostNotes ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;

  if (activities?.length > 0) {
    const { error: actError } = await db.from("activities").insert(
      activities.map((message, index) => ({
        lead_id: data.id,
        message,
        created_at: daysAgo(Math.max(activities.length - index, 0), 9),
      }))
    );
    if (actError) throw actError;
  }
  return data.id;
}

async function main() {
  console.log("[seed] Seeding The Social Dev CRM…");

  // Idempotency guard: refuse to double-seed a non-empty database.
  const { count } = await db.from("leads").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.error(`[seed] Database already has ${count} leads — aborting to avoid duplicates.`);
    process.exit(1);
  }

  const wonId = await seedLead(
    {
      businessName: "Café Aroma", contactPerson: "Neha Kulkarni", phone: "+91 98220 12345",
      email: "neha@cafearoma.in", website: "", location: "Pune, MH",
      service: "social_media_management", source: "instagram", budget: 180000,
      status: "won", priority: "high",
    },
    ["Lead created", "Tasting-room visit + proposal", "Deal won 🎉 — converted to client"]
  );

  const brandingWonId = await seedLead(
    {
      businessName: "GlowUp Salon", contactPerson: "Ritika Sharma", phone: "+91 99300 55221",
      email: "ritika@glowupsalon.in", website: "https://glowupsalon.in", location: "Mumbai, MH",
      service: "branding", source: "referral", budget: 60000,
      status: "won", priority: "medium",
    },
    ["Lead created", "Brand identity scope agreed", "Deal won 🎉 — converted to client"]
  );

  const negotiationId = await seedLead(
    {
      businessName: "TechNest Software Training", contactPerson: "Arvind Swamy", phone: "+91 91234 55667",
      email: "arvind@technesttraining.com", website: "https://technesttraining.com", location: "Bangalore, KA",
      service: "web_development", source: "linkedin", budget: 85000,
      status: "negotiation", priority: "high", nextFollowUpAt: daysAhead(2),
    },
    ["Lead created", "Requirements call — needs LMS website", "Proposal revised; negotiating timeline"]
  );

  const lostIdUnused = await seedLead(
    {
      businessName: "UrbanFit Studio", contactPerson: "Karan Mehta", phone: "+91 98111 22334",
      email: "karan@urbanfit.in", website: "", location: "Delhi, DL",
      service: "ads_management", source: "cold_email", budget: 30000,
      status: "lost", priority: "low", lostReason: "too_expensive",
      lostNotes: "Chose a cheaper freelancer.",
    },
    ["Lead created", "Sent ads package quote"]
  );

  await seedLead(
    {
      businessName: "Chai Sutta Bar Franchise – Indore", contactPerson: "Rohit Malviya",
      phone: "+91 98260 11223", email: "rohit@chaisuttabar-indore.in", website: "",
      location: "Indore, MP", service: "social_media_management", source: "instagram",
      budget: 25000, status: "new", priority: "high",
    },
    ["Lead created"]
  );

  const followUpId = await seedLead(
    {
      businessName: "Bake & Bloom Bakery", contactPerson: "Priya Nair", phone: "+91 99870 33445",
      email: "hello@bakeandbloom.co", website: "https://bakeandbloom.co", location: "Mumbai, MH",
      service: "graphic_design", source: "referral", budget: 18000,
      status: "follow_up", priority: "medium", nextFollowUpAt: daysAhead(0, 16),
    },
    ["Lead created", "Quotation sent for festival packaging design"]
  );

  // Clients for the two won leads:
  const { error: clientsError } = await db.from("clients").insert([
    {
      lead_id: wonId, project_name: "Social Media Retainer — 6 months",
      start_date: daysAgo(19), deadline: daysAhead(160),
      value: 180000, received: 60000, expenses: 12000,
      payment_status: "partial", project_status: "in_progress",
    },
    {
      lead_id: brandingWonId, project_name: "Brand Identity Package",
      start_date: daysAgo(37), deadline: daysAgo(5),
      value: 60000, received: 60000, expenses: 8000,
      payment_status: "paid", project_status: "completed",
    },
  ]);
  if (clientsError) throw clientsError;

  // Follow-ups across all buckets:
  const { error: followUpsError } = await db.from("follow_ups").insert([
    { lead_id: negotiationId, at: daysAgo(1, 15), method: "call", notes: "Discuss revised LMS proposal.", completed: false }, // overdue
    { lead_id: followUpId, at: daysAhead(0, 16), method: "whatsapp", notes: "Confirm packaging design quote.", completed: false }, // today
    { lead_id: wonId, at: daysAgo(2, 10), method: "whatsapp", notes: "Share month-1 content calendar.", completed: true },
  ]);
  if (followUpsError) throw followUpsError;

  console.log("[seed] Done ✔ — 6 leads (2 won → clients), 3 follow-ups seeded.");
}

main().catch((error) => {
  console.error("[seed] Failed:", error.message);
  process.exit(1);
});
