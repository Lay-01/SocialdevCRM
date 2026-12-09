import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useToast } from "@/components/ui";
import { deleteReminder } from "@/services/reminders";
import { loadNotifications } from "./notifications";
import { Bell, CalendarClock, FolderKanban, Trash2, X, Inbox } from "lucide-react";

const KIND_META = {
  reminder: { icon: Bell, label: "Reminder", color: "text-slate-400" },
  followup: { icon: CalendarClock, label: "Follow-up", color: "text-slate-400" },
  project: { icon: FolderKanban, label: "Project deadline", color: "text-slate-400" },
};

function formatWhen(at) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString([], {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationDrawer({ open, onClose }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    loadNotifications()
      .then((result) => {
        if (!cancelled) setItems(result);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  async function handleDeleteReminder(reminderId) {
    try {
      await deleteReminder(reminderId);
      setItems((current) => current.filter((item) => item.reminderId !== reminderId));
      toast.success("Reminder deleted");
      onClose();
    } catch (error) {
      toast.error(error?.message ?? "Failed to delete reminder");
    }
  }

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-label="Notifications">
      <div className="absolute inset-0 bg-slate-950/50" onClick={onClose} aria-hidden="true" />

      <aside className="absolute right-0 top-0 flex h-full w-[min(22rem,100vw)] flex-col bg-surface shadow-card ring-1 ring-slate-200/60">
        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-black">
              <Bell size={16} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-[11px] text-slate-400">Follow-ups · deadlines · reminders</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="text-xs text-slate-400">Loading notifications…</p>
          ) : items.length === 0 ? (
            <div className="grid place-items-center gap-2 py-10 text-center">
              <Inbox size={28} className="text-slate-300" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-600">You're all caught up</p>
              <p className="text-xs text-slate-400">
                Follow-ups, project deadlines and reminders will appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((item) => {
                const meta = KIND_META[item.kind];
                const Icon = meta.icon;
                return (
                  <li
                    key={item.id}
                    className="rounded-xl bg-elevated p-3 ring-1 ring-slate-200/60"
                  >
                    <div className="flex items-start gap-2">
                      <Icon size={15} className={`mt-0.5 shrink-0 ${meta.color}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-900">{item.title}</p>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          {meta.label} · {formatWhen(item.at)}
                        </p>
                        {item.note ? (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{item.note}</p>
                        ) : null}
                        <div className="mt-1.5 flex items-center gap-2">
                          {item.kind === "reminder" ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteReminder(item.reminderId)}
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-400 hover:bg-slate-100"
                            >
                              <Trash2 size={11} /> Delete
                            </button>
                          ) : null}
                          {item.kind === "followup" ? (
                            <Link to="/follow-ups" className="text-[11px] font-medium text-slate-400 hover:underline">
                              View follow-ups
                            </Link>
                          ) : null}
                          {item.kind === "project" ? (
                            <Link to="/projects" className="text-[11px] font-medium text-slate-400 hover:underline">
                              View projects
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}