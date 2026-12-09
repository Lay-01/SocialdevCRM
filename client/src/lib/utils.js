/** Joins conditional class names; skips falsy values. */
export function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Formats an amount (stored in major units) as agency currency. */
export function formatCurrency(amount) {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  return currencyFormatter.format(amount);
}

/** Formats an ISO date string (or Date) as e.g. "25 Aug 2026". */
export function formatDate(date) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/** Formats an ISO date string as e.g. "25 Aug, 2:30 PM". */
export function formatDateTime(date) {
  if (!date) return "—";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

/** True when both inputs fall on the same calendar day (local time). */
export function isSameDay(a, b = new Date()) {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/** Truncates text to maxLength with an ellipsis; safe for short labels. */
export function truncate(text, maxLength = 60) {
  if (!text || text.length <= maxLength) return text ?? "";
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}
