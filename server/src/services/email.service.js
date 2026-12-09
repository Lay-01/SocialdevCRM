import env from "../config/env.js";

/**
 * Dispatch password reset verification email.
 * Uses Resend's HTTPS API when credentials are configured. As a safety net,
 * direct calls without a configured provider still fail loudly (503) —
 * callers decide how to fall back (see password-reset.service.js, which
 * prints the code to the server console outside production).
 */
export async function sendPasswordResetEmail(toEmail, resetCode) {
  const subject = "The Social Dev CRM — Password Reset Verification Code";
  const bodyText = `Hello,\n\nYou requested a password reset for your account (${toEmail}).\n\nYour 6-digit verification code is: ${resetCode}\n\nThis code will expire in 15 minutes.\n\nIf you did not request this, please ignore this email.`;

  if (!env.email.isConfigured) {
    throw Object.assign(
      new Error("Password reset email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to server/.env."),
      { statusCode: 503, code: "EMAIL_NOT_CONFIGURED" }
    );
  }

  let response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.email.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.email.resendFromEmail,
        to: [toEmail],
        subject,
        text: bodyText,
      }),
    });
  } catch {
    throw Object.assign(new Error("Could not reach the email provider. Please try again."), {
      statusCode: 502,
      code: "EMAIL_DELIVERY_FAILED",
    });
  }

  if (!response.ok) {
    throw Object.assign(new Error("Could not deliver the password reset email. Check the email provider configuration."), {
      statusCode: 502,
      code: "EMAIL_DELIVERY_FAILED",
    });
  }

  return { dispatched: true };
}

export default { sendPasswordResetEmail };
