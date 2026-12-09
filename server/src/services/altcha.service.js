import { createChallenge, verifySolution } from "altcha-lib";
import { deriveKey } from "altcha-lib/algorithms/pbkdf2";
import env from "../config/env.js";

const ALGORITHM = "PBKDF2/SHA-256";
// A probabilistic 00-prefix challenge with a moderate PBKDF2 cost keeps the
// check meaningful without making sign-in take tens of seconds on phones.
const COST = 1_000;
const EXPIRY_MS = 5 * 60 * 1000;

export async function createAltchaChallenge() {
  return createChallenge({
    algorithm: ALGORITHM,
    cost: COST,
    deriveKey,
    expiresAt: new Date(Date.now() + EXPIRY_MS),
    hmacSignatureSecret: env.altcha.hmacSecret,
  });
}

export async function verifyAltchaPayload(payload) {
  if (typeof payload !== "string" || payload.length < 20) {
    console.warn("[altcha] payload too short or not a string:", typeof payload, payload?.length);
    return false;
  }

  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(payload, "base64").toString("utf8"));
  } catch (err) {
    console.warn("[altcha] base64/JSON decode failed:", err?.message);
    return false;
  }

  if (!decoded?.challenge || !decoded?.solution) {
    console.warn("[altcha] missing challenge or solution in decoded payload:", Object.keys(decoded ?? {}));
    return false;
  }

  try {
    const result = await verifySolution({
      challenge: decoded.challenge,
      solution: decoded.solution,
      deriveKey,
      hmacSignatureSecret: env.altcha.hmacSecret,
    });
    if (!result.verified) {
      console.warn("[altcha] verification failed:", {
        expired: result.expired,
        invalidSignature: result.invalidSignature,
        invalidSolution: result.invalidSolution,
      });
    }
    return result.verified === true;
  } catch (err) {
    console.warn("[altcha] verifySolution threw:", err?.message);
    return false;
  }
}
