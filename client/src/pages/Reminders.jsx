import { useEffect, useState } from "react";
import {
  PageHeader,
  Card,
  Button,
  Input,
  Textarea,
  Modal,
  Badge,
  EmptyState,
  useToast,
} from "@/components/ui";
import {
  listReminders,
  createReminder,
  updateReminder,
  deleteReminder,
  reminderStatus,
} from "@/services/reminders";
import { usePageTitle } from "@/lib/hooks";
import { Bell, Plus, Pencil, Trash2, CalendarClock } from "lucide-react";
import { usePermissions } from "@/lib/permissions";

const STATUS_META = {
  scheduled: { color: "blue", label: "Scheduled" },
  due: { color: "amber", label: "Due" },
  expired: { color: "slate", label: "Expired" },
};

function toLocalInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Reminders() {
  usePageTitle("Set Reminder");
  const toast = useToast();

  const { can } = usePermissions();

  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: "", note: "", at: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    listReminders()
      .then((data) => setReminders(data || []))
      .catch((error) => toast.error(error?.message ?? "Failed to load reminders"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm({ title: "", note: "", at: "" });
    setErrors({});
    setOpen(true);
  }

  function openEdit(reminder) {
    setEditingId(reminder.id);
    setForm({ title: reminder.title, note: reminder.note || "", at: toLocalInput(reminder.at) });
    setErrors({});
    setOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = "Title is required.";
    if (!form.at) nextErrors.at = "Date and time are required.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    try {
      const payload = { title: form.title, note: form.note, at: new Date(form.at).toISOString() };
      if (editingId) {
        await updateReminder(editingId, payload);
        toast.success("Reminder updated");
      } else {
        await createReminder(payload);
        toast.success("Reminder set");
      }
      setOpen(false);
      load();
    } catch (error) {
      setErrors({ submit: error?.message ?? "Failed to save reminder" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(reminder) {
    if (!window.confirm(`Delete reminder "${reminder.title}"?`)) return;
    try {
      await deleteReminder(reminder.id);
      setReminders((current) => current.filter((item) => item.id !== reminder.id));
      toast.success("Reminder deleted");
    } catch (error) {
      toast.error(error?.message ?? "Failed to delete reminder");
    }
  }

  return (
    <>
      <PageHeader
        title="Set Reminder"
        description="Create reminders with a date and time. Due reminders appear on the notification bell for 48 hours."
        actions={
          <Button onClick={openCreate} disabled={!can("reminders", "write")}>
            <Plus size={16} /> New Reminder
          </Button>
        }
      />

      <Card>
        {loading ? (
          <div className="p-8">
            <div className="animate-pulse space-y-3">
              <div className="h-10 rounded bg-slate-100" />
              <div className="h-10 rounded bg-slate-100" />
            </div>
          </div>
        ) : reminders.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No reminders yet"
            description="Set a reminder with a title, note, date and time. It will notify you when it's due."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {reminders.map((reminder) => {
              const status = reminderStatus(reminder);
              const meta = STATUS_META[status];
              return (
                <li key={reminder.id} className="flex items-start gap-3 p-4">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
                    <CalendarClock size={16} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{reminder.title}</p>
                      <Badge color={meta.color}>{meta.label}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">{formatWhen(reminder.at)}</p>
                    {reminder.note ? (
                      <p className="mt-1 text-xs text-slate-500">{reminder.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button size="sm" variant="secondary" disabled={!can("reminders", "write")} onClick={() => openEdit(reminder)}>
                      <Pencil size={13} /> Edit
                    </Button>
                    <Button size="sm" variant="danger" disabled={!can("reminders", "delete")} onClick={() => handleDelete(reminder)}>
                      <Trash2 size={13} /> Delete
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal
        isOpen={open}
        onClose={() => (saving ? null : setOpen(false))}
        title={editingId ? "Edit Reminder" : "New Reminder"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errors.submit ? (
            <div className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{errors.submit}</div>
          ) : null}

          <Input
            label="Title"
            required
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            error={errors.title}
            placeholder="e.g. Follow up with ABC Corp"
          />

          <Input
            label="Date and time"
            type="datetime-local"
            required
            value={form.at}
            onChange={(event) => setForm({ ...form, at: event.target.value })}
            error={errors.at}
          />

          <Textarea
            label="Note"
            rows={3}
            value={form.note}
            onChange={(event) => setForm({ ...form, note: event.target.value })}
            placeholder="Optional details"
          />

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : editingId ? "Update reminder" : "Set reminder"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}