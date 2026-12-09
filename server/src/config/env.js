import dotenv from "dotenv";
import { randomBytes } from "node:crypto";

// This module is imported by the whole server graph. Load the environment here
// so values exist before any module reads configuration (ESM dependency imports
// run before the entry-point body).
dotenv.config();

/**
 * Centralized, validated access to environment variables.
 * Fails fast at boot instead of leaking undefined config into runtime.
 */

function required(name) {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : null;
}

const sessionTtlMinutes = Number.parseInt(process.env.SESSION_TTL_MINUTES ?? "40", 10);
const sessionWarningMinutes = Number.parseInt(process.env.SESSION_WARNING_MINUTES ?? "2", 10);
const sessionAbsoluteHours = Number.parseInt(process.env.SESSION_ABSOLUTE_HOURS ?? "12", 10);
const rateLimitEnabled = process.env.RATE_LIMIT_ENABLED !== "false";

const port = Number.parseInt(process.env.PORT ?? "5000", 10);
if (Number.isNaN(port) || port <= 0 || port > 65535) {
  throw new Error(`[env] Invalid PORT: ${process.env.PORT}`);
}

const nodeEnv = process.env.NODE_ENV ?? "development";

const clientOrigins = (process.env.CLIENT_ORIGIN ?? "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Supabase credentials are optional at boot so the team can develop before
// keys arrive — every DB-touching feature must fail safely without them.
const supabaseUrl = required("SUPABASE_URL");
const supabaseServiceKey = required("SUPABASE_SERVICE_ROLE_KEY");

// Single-owner authentication. Development defaults keep the app usable
// before the owner picks real values; production refuses weak/missing ones.
const isProduction = nodeEnv === "production";
const authEmail = required("AUTH_EMAIL") ?? "";
const authPassword = required("AUTH_PASSWORD") ?? "";
const configuredAuthSecret = required("AUTH_JWT_SECRET");
const configuredAltchaSecret = required("ALTCHA_HMAC_SECRET");
const authSecret = configuredAuthSecret ?? randomBytes(32).toString("base64url");
const resendApiKey = required("RESEND_API_KEY");
const resendFromEmail = required("RESEND_FROM_EMAIL");
const aiProviderApiKey = required("AI_PROVIDER_API_KEY");
const altchaHmacSecret = configuredAltchaSecret ?? randomBytes(32).toString("hex");

function hasStrongPassword(password) {
  return (
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)
  );
}

if (
  isProduction &&
  (!authEmail ||
    !hasStrongPassword(authPassword) ||
    !configuredAuthSecret ||
    configuredAuthSecret.length < 32 ||
    !configuredAltchaSecret ||
    configuredAltchaSecret.length < 32)
) {
  throw new Error(
    "[env] Production requires AUTH_EMAIL, a strong AUTH_PASSWORD, and 32+ character AUTH_JWT_SECRET and ALTCHA_HMAC_SECRET values."
  );
}

const env = {
  port,
  nodeEnv,
  clientOrigins,
  supabase: {
    url: supabaseUrl,
    serviceKey: supabaseServiceKey,
    anonKey: required("SUPABASE_ANON_KEY"),
    isConfigured: Boolean(
      supabaseUrl &&
        supabaseUrl.includes("supabase.co") &&
        supabaseServiceKey &&
        !supabaseServiceKey.includes("YOUR_")
    ),
  },
  auth: {
    email: authEmail.toLowerCase(),
    password: authPassword,
    secret: authSecret ?? "dev-only-insecure-secret-change-me",
    tokenTtlSeconds: 24 * 60 * 60,
  },
  email: {
    resendApiKey,
    resendFromEmail,
    isConfigured: Boolean(resendApiKey && resendFromEmail),
  },
  aiProvider: {
    apiKey: aiProviderApiKey,
  },
  altcha: {
    hmacSecret: altchaHmacSecret ?? "dev-only-altcha-secret-change-me",
  },
  session: {
    ttlMinutes: Number.isNaN(sessionTtlMinutes) || sessionTtlMinutes <= 0 ? 40 : sessionTtlMinutes,
    warningMinutes: Number.isNaN(sessionWarningMinutes) || sessionWarningMinutes < 0 ? 2 : sessionWarningMinutes,
    absoluteHours: Number.isNaN(sessionAbsoluteHours) || sessionAbsoluteHours <= 0 ? 12 : sessionAbsoluteHours,
  },
  rateLimit: {
    enabled: rateLimitEnabled,
  },
};

export default env;
