/**
 * Bill store (browser-local).
 * Bills are kept in localStorage so the Bill Maker works in both live and demo
 * mode without any database/schema change. Each bill holds any number of
 * service line items, optional tax (%), optional extra charges, and a payment
 * mode (UPI with an optional QR image, or Bank with account details).
 */

const KEY = "tsd_bills";

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // ignore quota / storage failures
  }
}

const sortByNewest = (list) =>
  [...list].sort((a, b) => {
    const byDate = new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
    if (byDate !== 0) return byDate;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

function nextNumber(date) {
  const d = date ? new Date(date) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const seq = String(read().length + 1).padStart(3, "0");
  return `TSD-${y}${m}${day}-${seq}`;
}

/** Subtotal, tax amount and grand total for a bill. */
export function computeBillTotals(bill) {
  const items = Array.isArray(bill?.items) ? bill.items : [];
  const subtotal = items.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  const taxPercent = Number(bill?.taxPercent) || 0;
  const taxAmount = Math.round((subtotal * taxPercent) / 100 * 100) / 100;
  const extraCharges = Number(bill?.extraCharges) || 0;
  const total = Math.round((subtotal + taxAmount + extraCharges) * 100) / 100;
  return { subtotal, taxPercent, taxAmount, extraCharges, total };
}

export async function listBills() {
  return sortByNewest(read());
}

export async function getBill(id) {
  return read().find((bill) => bill.id === id) ?? null;
}

export async function createBill(payload = {}) {
  const list = read();
  const now = new Date().toISOString();
  const bill = {
    id: `bill_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    number: nextNumber(payload.date),
    date: payload.date || now.slice(0, 10),
    orgName: String(payload.orgName || "").trim(),
    orgLogo: payload.orgLogo || "",
    clientName: String(payload.clientName || "").trim(),
    clientPhone: String(payload.clientPhone || "").trim(),
    clientEmail: String(payload.clientEmail || "").trim(),
    items: (payload.items || []).map((item) => ({
      id: item.id || `itm_${Math.random().toString(36).slice(2, 8)}`,
      service: String(item.service || "").trim(),
      cost: Number(item.cost) || 0,
    })),
    taxPercent: Number(payload.taxPercent) || 0,
    extraCharges: Number(payload.extraCharges) || 0,
    paymentMode: payload.paymentMode === "bank" ? "bank" : "upi",
    upiId: String(payload.upiId || "").trim(),
    upiQr: payload.upiQr || "",
    qrAmount: String(payload.qrAmount || "").trim(),
    bank: {
      accountName: String(payload.bank?.accountName || "").trim(),
      accountNumber: String(payload.bank?.accountNumber || "").trim(),
      ifsc: String(payload.bank?.ifsc || "").trim(),
      bankName: String(payload.bank?.bankName || "").trim(),
    },
    notes: String(payload.notes || "").trim(),
    createdAt: now,
    updatedAt: now,
  };
  if (!bill.items.length || bill.items.some((item) => !item.service)) {
    throw Object.assign(new Error("Add at least one service with a name."), { statusCode: 422 });
  }
  list.push(bill);
  write(list);
  return bill;
}

export async function updateBill(id, payload = {}) {
  const list = read();
  const index = list.findIndex((bill) => bill.id === id);
  if (index < 0) throw Object.assign(new Error("Bill not found"), { statusCode: 404 });
  const current = list[index];
  const next = {
    ...current,
    date: payload.date ?? current.date,
    orgName: payload.orgName !== undefined ? String(payload.orgName).trim() : current.orgName,
    orgLogo: payload.orgLogo !== undefined ? payload.orgLogo : current.orgLogo,
    clientName: payload.clientName !== undefined ? String(payload.clientName).trim() : current.clientName,
    clientPhone: payload.clientPhone !== undefined ? String(payload.clientPhone).trim() : current.clientPhone,
    clientEmail: payload.clientEmail !== undefined ? String(payload.clientEmail).trim() : current.clientEmail,
    items:
      payload.items !== undefined
        ? payload.items.map((item) => ({
            id: item.id || `itm_${Math.random().toString(36).slice(2, 8)}`,
            service: String(item.service || "").trim(),
            cost: Number(item.cost) || 0,
          }))
        : current.items,
    taxPercent: payload.taxPercent !== undefined ? Number(payload.taxPercent) || 0 : current.taxPercent,
    extraCharges:
      payload.extraCharges !== undefined ? Number(payload.extraCharges) || 0 : current.extraCharges,
    paymentMode:
      payload.paymentMode !== undefined
        ? payload.paymentMode === "bank"
          ? "bank"
          : "upi"
        : current.paymentMode,
    upiId: payload.upiId !== undefined ? String(payload.upiId).trim() : current.upiId,
    upiQr: payload.upiQr !== undefined ? payload.upiQr : current.upiQr,
    qrAmount: payload.qrAmount !== undefined ? String(payload.qrAmount || "").trim() : current.qrAmount || "",
    bank: payload.bank !== undefined ? {
      accountName: String(payload.bank.accountName || "").trim(),
      accountNumber: String(payload.bank.accountNumber || "").trim(),
      ifsc: String(payload.bank.ifsc || "").trim(),
      bankName: String(payload.bank.bankName || "").trim(),
    } : current.bank,
    notes: payload.notes !== undefined ? String(payload.notes).trim() : current.notes,
    updatedAt: new Date().toISOString(),
  };
  if (!next.items.length || next.items.some((item) => !item.service)) {
    throw Object.assign(new Error("Add at least one service with a name."), { statusCode: 422 });
  }
  list[index] = next;
  write(list);
  return next;
}

export async function deleteBill(id) {
  write(read().filter((bill) => bill.id !== id));
  return { success: true, id };
}