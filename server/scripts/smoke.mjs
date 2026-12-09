/**
 * Live end-to-end smoke test — runs against the REAL API + Supabase.
 * Usage: server must be running on :5000 with DB configured, then:
 *   node scripts/_smoke.mjs
 */
import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const BASE = "http://localhost:5000/api";
let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ✔ ${name}`);
  } else {
    failed += 1;
    console.error(`  ✘ ${name} ${detail}`);
  }
}

async function api(path, { method = "GET", token, body } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let payload = null;
  try { payload = await response.json(); } catch { /* ignore */ }
  return { status: response.status, payload };
}

// Direct-DB cleanup of the smoke-test lead afterwards (no API delete by design):
const adminDb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function main() {
  console.log("\n— Auth —");
  const badLogin = await api("/auth/login", { method: "POST", body: { email: "owner@thesocialdev.in", password: "wrong" } });
  check("wrong password → 401", badLogin.status === 401);

  const login = await api("/auth/login", { method: "POST", body: { email: "owner@thesocialdev.in", password: "socialdev123" } });
  check("login → 200 + token", login.status === 200 && typeof login.payload?.token === "string");
  const token = login.payload.token;

  const unauth = await api("/leads");
  check("missing token on protected route → 401", unauth.status === 401);

  console.log("\n— Leads (seeded data) —");
  const list = await api("/leads?page=1&pageSize=8", { token });
  check("list leads → 200", list.status === 200);
  check("6 seeded leads visible", list.payload?.total === 6, `got ${list.payload?.total}`);

  console.log("\n— Lead lifecycle (create → negotiate → won) —");
  const created = await api("/leads", {
    method: "POST",
    token,
    body: {
      businessName: "Smoke Test Cafe",
      contactPerson: "Test Person",
      phone: "+91 90000 00000",
      email: "smoke@test.in",
      service: "web_development",
      source: "referral",
      budget: 42000,
      priority: "high",
    },
  });
  check("create lead → 201/200", [200, 201].includes(created.status));
  const leadId = created.payload?.id ?? created.payload?.lead?.id;
  check("created lead has id", Boolean(leadId));

  const invalid = await api("/leads", { method: "POST", token, body: { businessName: "" } });
  check("invalid create → 422 with field errors", invalid.status === 422 && Boolean(invalid.payload?.error?.fields));

  const got = await api(`/leads/${leadId}`, { token });
  const gotName = got.payload?.businessName ?? got.payload?.lead?.businessName;
  check("get lead → 200 with correct name", got.status === 200 && gotName === "Smoke Test Cafe");

  const note = await api(`/leads/${leadId}/notes`, { method: "POST", token, body: { message: "Smoke-test note" } });
  check("add note → 2xx", note.status >= 200 && note.status < 300);

  const badTransition = await api(`/leads/${leadId}/status`, { method: "PATCH", token, body: { status: "lost" } });
  check("lost without reason → 422", badTransition.status === 422);

  const negotiation = await api(`/leads/${leadId}/status`, { method: "PATCH", token, body: { status: "negotiation" } });
  check("status → negotiation ok", negotiation.status < 300);

  const won = await api(`/leads/${leadId}/status`, {
    method: "PATCH",
    token,
    body: { status: "won", projectName: "Smoke Site", projectValue: 42000 },
  });
  check("status → won ok", won.status < 300);

  console.log("\n— Clients & finance —");
  const clientsAfterWon = await api("/clients", { token });
  const smokeClient = JSON.stringify(clientsAfterWon.payload).includes("Smoke Site") ? findClient(clientsAfterWon.payload) : null;
  check("won auto-created client record", Boolean(smokeClient));
  const clientId = smokeClient?.id;

  if (clientId) {
    const patched = await api(`/clients/${clientId}`, { method: "PATCH", token, body: { received: 10000, paymentStatus: "partial" } });
    check("patch client received/status → 2xx", patched.status >= 200 && patched.status < 300);
  }

  const finance = await api("/finance", { token });
  check("finance summary → 200", finance.status === 200);

  console.log("\n— Follow-ups —");
  const scheduled = await api("/follow-ups", {
    method: "POST",
    token,
    body: { leadId, at: new Date(Date.now() + 86400000).toISOString(), method: "call", notes: "Smoke follow-up" },
  });
  check("schedule follow-up → 2xx", scheduled.status >= 200 && scheduled.status < 300);

  const fuList = await api("/follow-ups", { token });
  check("follow-up list → 200", fuList.status === 200);
  const buckets = fuList.payload ?? {};
  const allFus = [
    ...(buckets.overdue ?? []), ...(buckets.today ?? []),
    ...(buckets.upcoming ?? []), ...(buckets.completed ?? []),
  ];
  const smokeFu = allFus.find((f) => f.notes === "Smoke follow-up");
  check("scheduled follow-up appears in buckets", Boolean(smokeFu));

  if (smokeFu) {
    const completed = await api(`/follow-ups/${smokeFu.id}/complete`, { method: "PATCH", token });
    check("complete follow-up → 2xx", completed.status >= 200 && completed.status < 300);
  }

  console.log("\n— Metrics & analytics —");
  const dashboard = await api("/dashboard/metrics", { token });
  check("dashboard metrics → 200", dashboard.status === 200);
  const analytics = await api("/analytics?periodDays=90", { token });
  check("analytics (90d) → 200", analytics.status === 200);

  console.log("\n— Cleanup (restore seeded state) —");
  const del = await adminDb.from("leads").delete().eq("id", leadId);
  check("smoke lead removed (cascade)", !del.error);
  const clientsRestored = await api("/clients", { token });
  check("cascade removed smoke client", !JSON.stringify(clientsRestored.payload).includes("Smoke Site"));

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

function findClient(payload) {
  const rows = Array.isArray(payload) ? payload : (payload.clients ?? []);
  return rows.find((c) => c.projectName === "Smoke Site" || c.project_name === "Smoke Site") ?? null;
}

main().catch((error) => {
  console.error("[smoke] crashed:", error);
  process.exit(1);
});

