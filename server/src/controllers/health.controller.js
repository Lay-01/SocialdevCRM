import { isDatabaseConfigured } from "../config/supabase.js";

/**
 * GET /api/health
 * Liveness probe. Reports whether Supabase credentials have been provided
 * without leaking any secret material.
 */
function check(_request, response) {
  response.json({
    status: "ok",
    service: "thesocialdev-crm-api",
    database: isDatabaseConfigured() ? "configured" : "pending-credentials",
    timestamp: new Date().toISOString(),
  });
}

export default { check };
