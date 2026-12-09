import crypto from "node:crypto";
import env from "../config/env.js";
import getSupabaseClient, { isDatabaseConfigured } from "../config/supabase.js";
import { sendPasswordResetEmail } from "./email.service.js";
import { hashPassword, verifyPassword } from "./password.service.js";
import { loadUserByEmail } from "./permission.service.js";

const resetStore = new Map();
const TTL_MS = 15 * 60 * 1000;

function cleanup() {
  const now = Date.now();
  for (const [key, item] of resetStore.entries()) {
    if (item.expiresAt < now) {
      resetStore.delete(key);
    }
  }
}

setInterval(cleanup, 60 * 1000).unref();

export function validatePasswordPolicy(password) {
  if (!password || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must contain at least one uppercase letter.";
  }
  if (!/[a-z]/.test(password)) {
    return "Password must contain at least one lowercase letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must contain at least one number.";
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    return "Password must contain at least one special character.";
  }
  return null;
}

async function persistOwnerPassword(newPassword) {
  env.auth.password = newPassword;
  const supabase = isDatabaseConfigured() ? getSupabaseClient() : null;
  if (supabase) {
    try {
      const passwordHash = await hashPassword(newPassword);
      await supabase
        .from("users")
        .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
        .eq("email", env.auth.email);
    } catch {
      // Non-fatal if users table is not created yet
    }
  }
}

async function persistEmployeePassword(email, newPassword) {
  const supabase = isDatabaseConfigured() ? getSupabaseClient() : null;
  if (!supabase) {
    throw Object.assign(
      new Error("Password changes require a configured database."),
      { statusCode: 503, code: "DATABASE_NOT_CONFIGURED" }
    );
  }
  const passwordHash = await hashPassword(newPassword);
  const { error } = await supabase
    .from("users")
    .update({ password_hash: passwordHash, updated_at: new Date().toISOString() })
    .eq("email", email);
  if (error) throw error;
}

export async function changePassword(actingUser, currentPassword, newPassword) {
  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw Object.assign(new Error(policyError), {
      statusCode: 422,
      code: "WEAK_PASSWORD",
    });
  }

  if (!actingUser || actingUser.role === "owner") {
    // Owner: unchanged env credential verification.
    if (currentPassword !== env.auth.password) {
      throw Object.assign(new Error("Current password is incorrect"), {
        statusCode: 401,
        code: "INCORRECT_CURRENT_PASSWORD",
      });
    }
    await persistOwnerPassword(newPassword);
    return { success: true, message: "Password updated successfully." };
  }

  // Employee: verify against their own scrypt hash, then update.
  const user = await loadUserByEmail(actingUser.email);
  if (!user) {
    throw Object.assign(new Error("Account not found"), { statusCode: 404 });
  }
  const currentOk = await verifyPassword(String(currentPassword), user.password_hash);
  if (!currentOk) {
    throw Object.assign(new Error("Current password is incorrect"), {
      statusCode: 401,
      code: "INCORRECT_CURRENT_PASSWORD",
    });
  }
  await persistEmployeePassword(user.email, newPassword);
  return { success: true, message: "Password updated successfully." };
}

export async function createResetToken(email) {
  cleanup();
  const normalizedEmail = String(email).trim().toLowerCase();

  // Generate 6-digit code
  const code = crypto.randomInt(100000, 999999).toString();
  const tokenKey = `${normalizedEmail}:${code}`;

  resetStore.set(tokenKey, {
    email: normalizedEmail,
    code,
    expiresAt: Date.now() + TTL_MS,
  });

  // Dispatch email notification
  let message;
  if (env.email.isConfigured) {
    await sendPasswordResetEmail(normalizedEmail, code);
    // Generic confirmation notice WITHOUT leaking the code over HTTP
    message = `A 6-digit verification code has been sent to ${normalizedEmail}. Please check your inbox.`;
  } else if (env.nodeEnv === "production") {
    // Never pretend a verification code was delivered when nothing was sent.
    throw Object.assign(
      new Error(
        "Password reset email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to server/.env."
      ),
      { statusCode: 503, code: "EMAIL_NOT_CONFIGURED" }
    );
  } else {
    // Development/self-hosted fallback: no email provider configured, so the
    // code surfaces in the server console instead of an inbox. No code ever
    // travels over the HTTP payload.
    console.warn(
      `[auth] Email provider not configured (RESEND_* missing) — printing reset code to console.\n` +
        `[auth] Password reset code for ${normalizedEmail}: ${code} (expires in 15 minutes)`
    );
    message =
      `A 6-digit verification code has been generated for ${normalizedEmail}. ` +
      `Email delivery is not configured, so the code was printed to the API server console.`;
  }

  return { success: true, message };
}

export async function verifyAndResetPassword(email, resetToken, newPassword) {
  cleanup();
  const normalizedEmail = String(email).trim().toLowerCase();
  const code = String(resetToken).trim();
  const tokenKey = `${normalizedEmail}:${code}`;

  const entry = resetStore.get(tokenKey);
  if (!entry || entry.expiresAt < Date.now()) {
    throw Object.assign(new Error("Invalid or expired 6-digit verification code"), {
      statusCode: 400,
      code: "INVALID_RESET_TOKEN",
    });
  }

  const policyError = validatePasswordPolicy(newPassword);
  if (policyError) {
    throw Object.assign(new Error(policyError), {
      statusCode: 422,
      code: "WEAK_PASSWORD",
    });
  }

  resetStore.delete(tokenKey);

  // Owner resets update the env credential; employees update their own row.
  if (normalizedEmail === env.auth.email) {
    await persistOwnerPassword(newPassword);
  } else {
    await persistEmployeePassword(normalizedEmail, newPassword);
  }

  return {
    success: true,
    message: "Password updated successfully. You may now sign in with your new password.",
  };
}

export default { validatePasswordPolicy, changePassword, createResetToken, verifyAndResetPassword };