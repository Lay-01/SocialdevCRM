import crypto from "node:crypto";
import { promisify } from "node:util";

/**
 * Password hashing with Node's built-in scrypt (no external dependency).
 *
 * Stored format:  scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>
 * scrypt is a memory-hard KDF, appropriate for password storage. Verification
 * is constant-time. Plaintext passwords are never stored or logged.
 */

const scrypt = promisify(crypto.scrypt);

const PARAMS = { N: 16384, r: 8, p: 1, keylen: 64 };
const SALT_BYTES = 16;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = await scrypt(String(password), salt, PARAMS.keylen, {
    N: PARAMS.N,
    r: PARAMS.r,
    p: PARAMS.p,
  });
  return [
    "scrypt",
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString("hex"),
    derived.toString("hex"),
  ].join("$");
}

export async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, nRaw, rRaw, pRaw, saltHex, hashHex] = parts;
  const N = Number.parseInt(nRaw, 10);
  const r = Number.parseInt(rRaw, 10);
  const p = Number.parseInt(pRaw, 10);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;

  let salt;
  let expected;
  try {
    salt = Buffer.from(saltHex, "hex");
    expected = Buffer.from(hashHex, "hex");
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  let actual;
  try {
    actual = await scrypt(String(password), salt, expected.length, { N, r, p });
  } catch {
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

/** True when a stored value looks like a legacy plaintext password (needs rehash). */
export function isLegacyPlaintext(stored) {
  return typeof stored === "string" && !stored.startsWith("scrypt$");
}

export default { hashPassword, verifyPassword, isLegacyPlaintext };