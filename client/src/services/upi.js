/**
 * UPI ID persistence for the Amount QR Maker.
 * Stored in browser localStorage (key: tsd_upi) alongside the rest of the
 * browser-local billing data — no backend or database change. Only the UPI ID
 * and an optional payee name are stored; never UPI PINs, passwords or bank
 * credentials. Format validation is a best-effort check only: it does not
 * prove a UPI ID is active or owned by the current user.
 */

const KEY = "tsd_upi";

function readRecord() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeRecord(record) {
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    /* ignore quota / storage failures */
  }
}

const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/;

export function isUpiIdValid(id) {
  if (id === null || id === undefined) return false;
  return UPI_ID_PATTERN.test(String(id).trim());
}

export function getUpiId() {
  const record = readRecord();
  return record && record.upiId ? record : null;
}

export function saveUpiId(record) {
  const upiId = String(record?.upiId ?? "").trim();
  if (!isUpiIdValid(upiId)) {
    throw new Error("Enter a valid UPI ID (for example username@okaxis).");
  }
  const payeeName = String(record?.payeeName ?? "").trim() || undefined;
  writeRecord({ upiId, payeeName });
  return readRecord();
}

export function clearUpiId() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

/** Validates a positive decimal amount string and normalizes it to two decimals ("500" → "500.00"). */
export function normalizeAmount(raw) {
  const s = String(raw ?? "").trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) return null;
  const [intPart, fracPart = ""] = s.split(".");
  const whole = Number(intPart);
  const fraction = fracPart ? Number(fracPart) : 0;
  if (whole === 0 && fraction === 0) return null;
  const padded = (fracPart + "00").slice(0, 2);
  return `${whole}.${padded}`;
}

/** Builds a standard UPI payment URI (upi://pay?...) with encoded parameters. */
export function buildUpiUri({ upiId, amount, payeeName, note }) {
  const parts = [`pa=${encodeURIComponent(String(upiId))}`];
  if (payeeName) parts.push(`pn=${encodeURIComponent(String(payeeName))}`);
  parts.push(`am=${encodeURIComponent(String(amount))}`);
  parts.push("cu=INR");
  if (note) parts.push(`tn=${encodeURIComponent(String(note))}`);
  return `upi://pay?${parts.join("&")}`;
}