import { createClient } from "@supabase/supabase-js";
import env from "./env.js";

/**
 * Transient-error resilience.
 *
 * The Supabase platform occasionally rejects a valid service key with
 * "JWT issued at future" (auth node clock skew). The error clears on a
 * subsequent attempt seconds later, so we transparently retry those
 * responses at the transport level instead of surfacing 502s to the UI
 * (which previously made pages appear randomly broken / show mock data).
 */
const TRANSIENT_AUTH_ERROR = /JWT issued at future|Failed to fetch|fetch failed|network|ECONNRESET|ETIMEDOUT/i;
const RETRY_ATTEMPTS = 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function installFetchRetry() {
  const nativeFetch = globalThis.fetch?.bind(globalThis);
  if (!nativeFetch) return;

  let supabaseHost = null;
  try {
    supabaseHost = env.supabase.url ? new URL(env.supabase.url).host : null;
  } catch {
    supabaseHost = null;
  }
  if (!supabaseHost || globalThis.__supabaseFetchRetryInstalled) return;

  globalThis.fetch = async (input, init) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input?.url ?? "";
    let urlHost = null;
    try {
      urlHost = new URL(url).host;
    } catch {
      urlHost = null;
    }

    // Only guard calls aimed at the configured Supabase project.
    if (!init || !urlHost || urlHost !== supabaseHost) {
      return nativeFetch(input, init);
    }

    let response = await nativeFetch(input, init);
    for (let attempt = 1; attempt <= RETRY_ATTEMPTS && response && !response.ok; attempt += 1) {
      const text = await response.clone().text().catch(() => "");
      if (!TRANSIENT_AUTH_ERROR.test(text)) break;

      await sleep(attempt * 250);
      response = await nativeFetch(input, init);
    }
    return response;
  };
  globalThis.__supabaseFetchRetryInstalled = true;
}

installFetchRetry();

/**
 * Supabase client singleton (server-side).
 *
 * Security:
 * - Uses the SERVICE ROLE key, which bypasses Row Level Security.
 *   It must never leave this process — all client access goes through our API.
 * - Created lazily-safe: if credentials are missing we expose `isConfigured`
 *   so routes can respond with a clear 503 instead of crashing.
 */
let client = null;

function getClient() {
  if (!env.supabase.isConfigured) {
    throw Object.assign(
      new Error("Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."),
      { statusCode: 503, code: "DATABASE_NOT_CONFIGURED" }
    );
  }
  if (!client) {
    client = createClient(env.supabase.url, env.supabase.serviceKey, {
      auth: {
        // The service role key is already privileged; persisting sessions is
        // meaningless server-side and auto-refresh adds failure modes.
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return client;
}

export function isDatabaseConfigured() {
  return env.supabase.isConfigured;
}

export default getClient;
