import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Input,
  Select,
  Textarea,
  EmptyState,
  Modal,
  FormField,
} from "@/components/ui";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";
import {
  listFollowUps,
  completeFollowUp,
  scheduleFollowUp,
  updateFollowUp,
  deleteFollowUp,
  listLeads,
  listClients,
  listProjects,
} from "@/services";
import { FOLLOW_UP_METHODS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import {
  CalendarClock,
  Check,
  AlertTriangle,
  CalendarDays,
  Clock3,
  Plus,
  Search,
  RotateCcw,
  Pencil,
  Trash2,
  Calendar,
  XCircle,
} from "lucide-react";
import { usePermissions } from "@/lib/permissions";

export default function FollowUps() {
  usePageTitle("Follow-ups");
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "all";

  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [groups, setGroups] = useState({ overdue: [], today: [], upcoming: [], completed: [], cancelled: [], all: [] });
  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  // Filter States
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");

  // Modals
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState(null);

  // Form State
  const [formLeadId, setFormLeadId] = useState("");
  const [formClientId, setFormClientId] = useState("");
  const [formProjectId, setFormProjectId] = useState("");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10));
  const [formTime, setFormTime] = useState("11:00 AM");
  const [formMethod, setFormMethod] = useState("call");
  const [formNotes, setFormNotes] = useState("");
  const [formError, setFormError] = useState(null);

  function loadData() {
    setLoading(true);
    Promise.all([
      listFollowUps(),
      listLeads(),
      listClients(),
      listProjects(),
    ])
      .then(([fuData, leadData, clientData, projData]) => {
        setGroups(fuData || { overdue: [], today: [], upcoming: [], completed: [], cancelled: [], all: [] });
        setLeads(leadData?.items || leadData || []);
        setClients(clientData || []);
        setProjects(projData || []);
        setError(null);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, []);

  function resetFilters() {
    setSearch("");
    setMethodFilter("all");
    setActiveTab("all");
    setSearchParams({});
  }

  async function handleComplete(followUpId) {
    setBusyId(followUpId);
    try {
      await completeFollowUp(followUpId);
      loadData();
    } catch (err) {
      alert(err.message || "Failed to mark follow-up as completed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelFollowUp(followUpId) {
    setBusyId(followUpId);
    try {
      await updateFollowUp(followUpId, { status: "cancelled" });
      loadData();
    } catch (err) {
      alert(err.message || "Failed to cancel the follow-up.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(followUpId) {
    if (!confirm("Are you sure you want to delete this follow-up?")) return;
    setBusyId(followUpId);
    try {
      await deleteFollowUp(followUpId);
      loadData();
    } catch (err) {
      alert(err.message || "Failed to delete the follow-up.");
    } finally {
      setBusyId(null);
    }
  }

  function openScheduleModal(initialData = null) {
    if (initialData) {
      setEditingFollowUp(initialData);
      setFormLeadId(initialData.leadId || "");
      setFormClientId(initialData.clientId || "");
      setFormProjectId(initialData.projectId || "");
      setFormDate(initialData.at ? initialData.at.slice(0, 10) : new Date().toISOString().slice(0, 10));
      setFormTime(initialData.time || "11:00 AM");
      setFormMethod(initialData.method || "call");
      setFormNotes(initialData.notes || "");
    } else {
      setEditingFollowUp(null);
      setFormLeadId("");
      setFormClientId("");
      setFormProjectId("");
      setFormDate(new Date().toISOString().slice(0, 10));
      setFormTime("11:00 AM");
      setFormMethod("call");
      setFormNotes("");
    }
    setFormError(null);
    setIsScheduleModalOpen(true);
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (!formDate || !formMethod) {
      setFormError("Date and method are required.");
      return;
    }

    try {
      const payload = {
        leadId: formLeadId || null,
        clientId: formClientId || null,
        projectId: formProjectId || null,
        at: formDate,
        time: formTime,
        method: formMethod,
        notes: formNotes,
      };

      if (editingFollowUp) {
        await updateFollowUp(editingFollowUp.id, payload);
      } else {
        await scheduleFollowUp(payload);
      }
      setIsScheduleModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.message || "Failed to save follow-up.");
    }
  }

  // Get current list based on tab
  const allList = groups.all || [];
  let currentList = allList;
  if (activeTab === "today") currentList = groups.today;
  if (activeTab === "upcoming") currentList = groups.upcoming;
  if (activeTab === "overdue") currentList = groups.overdue;
  if (activeTab === "completed") currentList = groups.completed;
  if (activeTab === "cancelled") currentList = groups.cancelled;

  // Filter list
  const filteredList = currentList.filter((item) => {
    if (methodFilter !== "all" && item.method !== methodFilter) return false;
    if (search.trim()) {
      const term = search.toLowerCase();
      const leadName = item.lead?.businessName?.toLowerCase() || "";
      const clientName = item.client?.businessName?.toLowerCase() || "";
      const projName = item.project?.projectName?.toLowerCase() || "";
      const notesStr = item.notes?.toLowerCase() || "";
      if (!leadName.includes(term) && !clientName.includes(term) && !projName.includes(term) && !notesStr.includes(term)) {
        return false;
      }
    }
    return true;
  });

  return (
    <>
      <PageHeader
        title="Follow-ups Pipeline"
        description="Never miss a touchpoint — track due today, upcoming, overdue, and completed follow-ups."
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["followups", "pipeline", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
            <Button
              onClick={() => openScheduleModal()}
              disabled={!can("follow_ups", "write")}
            >
              <Plus size={16} /> Schedule Follow-up
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap items-center gap-1 border-b border-slate-200 pb-2">
        <button
          onClick={() => {
            setActiveTab("all");
            setSearchParams({});
          }}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === "all" ? "bg-white text-black shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          All ({allList.length})
        </button>

        <button
          onClick={() => {
            setActiveTab("today");
            setSearchParams({ tab: "today" });
          }}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === "today" ? "bg-white text-black shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Due Today ({groups.today.length})
        </button>

        <button
          onClick={() => {
            setActiveTab("upcoming");
            setSearchParams({ tab: "upcoming" });
          }}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === "upcoming" ? "bg-white text-black shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Upcoming ({groups.upcoming.length})
        </button>

        <button
          onClick={() => {
            setActiveTab("overdue");
            setSearchParams({ tab: "overdue" });
          }}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === "overdue" ? "bg-white text-black shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Overdue ({groups.overdue.length})
        </button>

        <button
          onClick={() => {
            setActiveTab("completed");
            setSearchParams({ tab: "completed" });
          }}
          className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === "completed" ? "bg-white text-black shadow-sm" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Completed ({groups.completed.length})
        </button>
      </div>

      {/* Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search follow-ups or contacts..."
                className="pl-9 text-xs"
              />
            </div>

            <Select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">All Methods</option>
              {FOLLOW_UP_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>

          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset Filters
          </Button>
        </div>
      </Card>

      {/* Follow-ups List */}
      {loading ? (
        <Card className="p-8">
          <div className="animate-pulse space-y-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-14 rounded-lg bg-slate-100" />
            ))}
          </div>
        </Card>
      ) : error ? (
        <Card className="p-8 text-center text-rose-600">
          <p>Error loading follow-ups: {error.message}</p>
        </Card>
      ) : filteredList.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title="No follow-ups found"
            description="Schedule a follow-up or change your search filter."
            action={
              can("follow_ups", "write") ? (
                <Button size="sm" onClick={() => openScheduleModal()}>
                  <Plus size={14} /> Schedule Follow-up
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-slate-100">
            {filteredList.map((item) => {
              const methodLabel =
                FOLLOW_UP_METHODS.find((m) => m.value === item.method)?.label || item.method;

              let statusBadge = <Badge color="slate">Upcoming</Badge>;
              if (item.status === "due_today") statusBadge = <Badge color="amber">Due Today</Badge>;
              if (item.status === "overdue") statusBadge = <Badge color="rose">Overdue</Badge>;
              if (item.status === "completed") statusBadge = <Badge color="emerald">Completed</Badge>;
              if (item.status === "cancelled") statusBadge = <Badge color="rose">Cancelled</Badge>;

              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-slate-50/50">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {item.lead ? (
                          <Link to={`/leads/${item.lead.id}`} className="hover:text-brand-600">
                            {item.lead.businessName} (Lead)
                          </Link>
                        ) : item.client ? (
                          <span className="text-slate-800">{item.client.businessName} (Client)</span>
                        ) : item.project ? (
                          <Link to={`/projects/${item.project.id}`} className="hover:text-brand-600">
                            {item.project.projectName} (Project)
                          </Link>
                        ) : (
                          "General Follow-up"
                        )}
                      </span>
                      {statusBadge}
                      <Badge color="slate">{methodLabel}</Badge>
                    </div>

                    <p className="text-xs text-slate-600">{item.notes || "No notes added."}</p>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400">
                      <span>Date: {formatDate(item.at)}</span>
                      {item.time ? <span>Time: {item.time}</span> : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!item.completed && item.status !== "cancelled" ? (
                      <Button
                        size="sm"
                        variant="emerald"
                        disabled={!can("follow_ups", "write") || busyId === item.id}
                        onClick={() => handleComplete(item.id)}
                      >
                        <Check size={14} /> Done
                      </Button>
                    ) : null}

                    <Button size="sm" variant="secondary" disabled={!can("follow_ups", "write")} onClick={() => openScheduleModal(item)}>
                      <Pencil size={13} /> Edit
                    </Button>

                    {!item.completed && item.status !== "cancelled" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!can("follow_ups", "write") || busyId === item.id}
                        onClick={() => handleCancelFollowUp(item.id)}
                      >
                        <XCircle size={13} /> Cancel
                      </Button>
                    ) : null}

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!can("follow_ups", "delete") || busyId === item.id}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={13} className="text-rose-500" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* Schedule / Edit Modal */}
      <Modal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        title={editingFollowUp ? "Edit Follow-up" : "Schedule Follow-up"}
      >
        <form onSubmit={handleSaveSchedule} className="space-y-4">
          {formError ? <div className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{formError}</div> : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {leads.length > 0 ? (
              <FormField label="Related Lead">
                <Select value={formLeadId} onChange={(e) => setFormLeadId(e.target.value)}>
                  <option value="">-- None --</option>
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.businessName}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}

            {clients.length > 0 ? (
              <FormField label="Related Client">
                <Select value={formClientId} onChange={(e) => setFormClientId(e.target.value)}>
                  <option value="">-- None --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.businessName}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}

            {projects.length > 0 ? (
              <FormField label="Related Project">
                <Select value={formProjectId} onChange={(e) => setFormProjectId(e.target.value)}>
                  <option value="">-- None --</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName}
                    </option>
                  ))}
                </Select>
              </FormField>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Follow-up Date" required>
              <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
            </FormField>

            <FormField label="Follow-up Time">
              <Input value={formTime} onChange={(e) => setFormTime(e.target.value)} placeholder="e.g. 11:00 AM" />
            </FormField>
          </div>

          <FormField label="Contact Method" required>
            <Select value={formMethod} onChange={(e) => setFormMethod(e.target.value)}>
              {FOLLOW_UP_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </FormField>

          <FormField label="Follow-up Notes / Agenda">
            <Textarea
              rows={3}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="What needs to be discussed or sent..."
            />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button type="button" variant="secondary" onClick={() => setIsScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingFollowUp ? "Update Follow-up" : "Schedule Follow-up"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
