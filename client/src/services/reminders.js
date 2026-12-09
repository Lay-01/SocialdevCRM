/**
 * Reminders store (browser-local).
 * Reminders are kept in localStorage so they work in both live and demo mode
 * without any database/schema change. A reminder notifies from its date/time
 * until 48 hours after, then stops notifying (until deleted).
 */

const KEY = "tsd_reminders";
const NOTIFY_WINDOW_MS = 48 * 60 * 60 * 1000;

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

const sortByAt = (list) =>
  [...list].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

export async function listReminders() {
  return sortByAt(read());
}

export async function createReminder({ title, note = "", at }) {
  const list = read();
  const reminder = {
    id: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: String(title || "").trim(),
    note: String(note || "").trim(),
    at: new Date(at).toISOString(),
    createdAt: new Date().toISOString(),
  };
  if (!reminder.title) throw Object.assign(new Error("Title is required"), { statusCode: 422 });
  if (Number.isNaN(new Date(reminder.at).getTime())) {
    throw Object.assign(new Error("A valid date and time is required"), { statusCode: 422 });
  }
  list.push(reminder);
  write(list);
  return reminder;
}

export async function updateReminder(id, payload = {}) {
  const list = read();
  const index = list.findIndex((item) => item.id === id);
  if (index < 0) throw Object.assign(new Error("Reminder not found"), { statusCode: 404 });
  const next = { ...list[index] };
  if (payload.title !== undefined) {
    next.title = String(payload.title).trim();
    if (!next.title) throw Object.assign(new Error("Title is required"), { statusCode: 422 });
  }
  if (payload.note !== undefined) next.note = String(payload.note).trim();
  if (payload.at !== undefined) {
    next.at = new Date(payload.at).toISOString();
    if (Number.isNaN(new Date(next.at).getTime())) {
      throw Object.assign(new Error("A valid date and time is required"), { statusCode: 422 });
    }
  }
  list[index] = next;
  write(list);
  return next;
}

export async function deleteReminder(id) {
  write(read().filter((item) => item.id !== id));
  return { success: true, id };
}

/** True while the reminder should appear on the notification bell. */
export function isReminderNotifying(reminder) {
  const at = new Date(reminder.at).getTime();
  if (Number.isNaN(at)) return false;
  const now = Date.now();
  return now >= at && now - at <= NOTIFY_WINDOW_MS;
}

/** Scheduled | Due | Expired — for the reminders list UI. */
export function reminderStatus(reminder) {
  const at = new Date(reminder.at).getTime();
  if (Number.isNaN(at)) return "scheduled";
  const now = Date.now();
  if (now < at) return "scheduled";
  if (now - at <= NOTIFY_WINDOW_MS) return "due";
  return "expired";
}