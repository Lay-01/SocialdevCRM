import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import app from "../src/app.js";
import env from "../src/config/env.js";
import { solveChallenge } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";

/**
 * API integration tests — boots the real Express app on an ephemeral port and
 * exercises the HTTP contract end-to-end WITHOUT a database (Supabase
 * credentials are optional at boot; DB-touching routes must fail with a
 * graceful 503 rather than crashing).
 *
 * Run with: npm test  (from server/)
 */

const DEV_EMAIL = env.auth.email;
const DEV_PASSWORD = env.auth.password;

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

async function api(path, { method = "GET", token, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON body is itself an assertion target in some tests.
  }
  return { status: response.status, body: payload };
}

function extractCaptchaAnswer(svg) {
  if (!svg) return "";
  const matches = [...svg.matchAll(/<text[^>]*>([^<]+)<\/text>/g)];
  return matches.map((m) => m[1]).join("");
}

async function getCaptcha() {
  const { body } = await api("/api/auth/captcha");
  return body;
}

async function getAltcha() {
  const { body } = await api("/api/altcha/challenge");
  const solution = await solveChallenge({ challenge: body, deriveKey });
  return Buffer.from(JSON.stringify({ challenge: body, solution })).toString("base64");
}

async function login() {
  const altcha = await getAltcha();
  const { body } = await api("/api/auth/login", {
    method: "POST",
    body: {
      email: DEV_EMAIL,
      password: DEV_PASSWORD,
      altcha,
    },
  });
  return body.token;
}

async function loginAndCapture(overrides = {}) {
  const altcha = await getAltcha();
  return api("/api/auth/login", {
    method: "POST",
    body: {
      email: DEV_EMAIL,
      password: DEV_PASSWORD,
      altcha,
      ...overrides,
    },
  });
}

describe("GET /api/health", () => {
  it("is public and reports database configuration state", async () => {
    const { status, body } = await api("/api/health");
    assert.equal(status, 200);
    assert.equal(body.service, "thesocialdev-crm-api");
    assert.ok(["configured", "pending-credentials"].includes(body.database));
  });
});

describe("GET /api/auth/captcha", () => {
  it("generates a visual captcha challenge with SVG", async () => {
    const { status, body } = await api("/api/auth/captcha");
    assert.equal(status, 200);
    assert.ok(body.captchaId);
    assert.ok(body.captchaSvg.includes("<svg"));
    const answer = extractCaptchaAnswer(body.captchaSvg);
    assert.equal(answer.length, 5);
  });
});

describe("POST /api/auth/login", () => {
  it("returns a JWT for valid credentials and valid ALTCHA proof", async () => {
    const { status, body } = await loginAndCapture();
    assert.equal(status, 200);
    assert.match(body.token, /\S+\.\S+\.\S+/);
    assert.equal(body.user.email, DEV_EMAIL);
    assert.ok(body.expiresInSeconds > 0);
  });

  it("rejects login with invalid ALTCHA proof", async () => {
    const { status, body } = await api("/api/auth/login", {
      method: "POST",
      body: {
        email: DEV_EMAIL,
        password: DEV_PASSWORD,
        altcha: "invalid-altcha-payload",
      },
    });
    assert.equal(status, 422);
    assert.equal(body.error.code, "INVALID_ALTCHA");
  });

  it("rejects wrong password without revealing which field failed", async () => {
    const { status, body } = await loginAndCapture({ password: "wrong-password" });
    assert.equal(status, 401);
    assert.equal(body.error.code, "INVALID_CREDENTIALS");
    assert.equal(body.error.message, "Invalid email or password");
  });

  it("rejects unknown email", async () => {
    const { status } = await loginAndCapture({ email: "intruder@example.com" });
    assert.equal(status, 401);
  });

  it("validates input shape with per-field errors (422)", async () => {
    const { status, body } = await api("/api/auth/login", {
      method: "POST",
      body: { email: "not-an-email", password: "" },
    });
    assert.equal(status, 422);
    assert.equal(body.error.code, "VALIDATION_ERROR");
    assert.ok(body.error.fields.email);
    assert.ok(body.error.fields.password);
  });
});

describe("POST /api/auth/forgot-password & /api/auth/reset-password", () => {
  it("does not expose a reset code and reports unavailable email delivery", async () => {
    const forgotRes = await api("/api/auth/forgot-password", {
      method: "POST",
      body: { email: DEV_EMAIL },
    });
    assert.ok([200, 503].includes(forgotRes.status));
    if (forgotRes.status === 503) {
      assert.equal(forgotRes.body.error.code, "EMAIL_NOT_CONFIGURED");
      return;
    }
    assert.equal(forgotRes.body.resetToken, undefined);
    assert.ok(forgotRes.body.message.length > 0);
    // The 6-digit code must never travel over the wire — delivery happens by
    // email or (in development) via the server console only.
    assert.ok(!/\b\d{6}\b/.test(forgotRes.body.message));

    const resetRes = await api("/api/auth/reset-password", {
      method: "POST",
      body: {
        email: DEV_EMAIL,
        resetToken: "000000",
        newPassword: "NewPassword1!",
      },
    });
    assert.equal(resetRes.status, 400);
    assert.equal(resetRes.body.error.code, "INVALID_RESET_TOKEN");
  });
});

describe("authentication guard", () => {
  it("blocks business routes without a token", async () => {
    const { status, body } = await api("/api/leads");
    assert.equal(status, 401);
    assert.equal(body.error.code, "UNAUTHORIZED");
  });

  it("rejects tampered tokens", async () => {
    const token = await login();
    const { status, body } = await api("/api/leads", { token: `${token}tampered` });
    assert.equal(status, 401);
    assert.equal(body.error.code, "TOKEN_INVALID");
  });

  it("accepts a freshly-issued token structurally (may 503 pre-database)", async () => {
    const token = await login();
    const { status, body } = await api("/api/leads?search=acme&page=1", { token });
    // Without Supabase credentials every DB-backed route fails safely:
    if (status === 503) {
      assert.equal(body.error.code, "DATABASE_NOT_CONFIGURED");
      assert.ok(body.error.message.length > 0);
    } else {
      assert.equal(status, 200);
    }
  });

  it("rejects malformed JSON bodies cleanly", async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    assert.equal(response.status, 400);
  });
});

describe("input validation on protected write routes", () => {
  it("422s invalid lead creation before touching the database", async () => {
    const token = await login();
    const { status, body } = await api("/api/leads", {
      method: "POST",
      token,
      body: { businessName: "", contactPerson: "", phone: "", budget: -5 },
    });
    assert.equal(status, 422);
    assert.ok(body.error.fields.businessName);
    assert.ok(body.error.fields.contactPerson);
    assert.ok(body.error.fields.phone);
    assert.ok(body.error.fields.budget);
  });

  it("rejects unknown properties on lead creation (strict schema)", async () => {
    const token = await login();
    const { status } = await api("/api/leads", {
      method: "POST",
      token,
      body: { businessName: "X", contactPerson: "Y", phone: "1", evil: true },
    });
    assert.equal(status, 422);
  });

  it("requires lostReason when marking a lead lost", async () => {
    const token = await login();
    const { status, body } = await api("/api/leads/some-id/status", {
      method: "PATCH",
      token,
      body: { status: "lost" },
    });
    assert.equal(status, 422);
    assert.ok(body.error.fields.lostReason);
  });

  it("rejects invalid status values", async () => {
    const token = await login();
    const { status } = await api("/api/leads/some-id/status", {
      method: "PATCH",
      token,
      body: { status: "hacked" },
    });
    assert.equal(status, 422);
  });

  it("422s empty client updates", async () => {
    const token = await login();
    const { status, body } = await api(
      "/api/clients/00000000-0000-0000-0000-000000000000",
      { method: "PATCH", token, body: {} }
    );
    assert.equal(status, 422);
    // Refine message lands in the per-field map under the "_" key:
    assert.match(body.error.fields._ ?? "", /no changes/i);
  });

  it("422s out-of-range analytics periods", async () => {
    const token = await login();
    const { status } = await api("/api/analytics?periodDays=99999", { token });
    assert.equal(status, 422);
  });
});

describe("routing & security surface", () => {
  it("returns JSON 404 for unknown routes (authed)", async () => {
    const token = await login();
    const { status, body } = await api("/api/does-not-exist", { token });
    assert.equal(status, 404);
    assert.equal(body.error.code, "NOT_FOUND");
  });

  it("401s unknown routes when unauthenticated (guard runs first)", async () => {
    const { status } = await api("/api/does-not-exist");
    assert.equal(status, 401);
  });

  it("never exposes stack traces in error payloads", async () => {
    const token = await login();
    const { body } = await api("/api/leads", {
      method: "POST",
      token,
      body: { businessName: "x".repeat(300), contactPerson: "y", phone: "z" },
    });
    assert.equal(/at\s.+\(/.test(JSON.stringify(body)), false);
  });

  it("sets hardening headers via helmet", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.ok(response.headers.get("x-content-type-options"));
  });
});

describe("authentication rate limits", () => {
  it("limits repeated login requests before validation or credential checks", async () => {
    let response;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      response = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "person@example.com", password: "invalid" }),
      });
      if (response.status === 429) break;
    }

    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
  });

  it("limits repeated CAPTCHA challenge requests and returns a retry delay", async () => {
    let response;
    for (let attempt = 0; attempt < 35; attempt += 1) {
      response = await fetch(`${baseUrl}/api/auth/captcha`);
      if (response.status === 429) break;
    }

    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get("retry-after")) > 0);
  });
});
