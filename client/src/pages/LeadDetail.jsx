import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  PageHeader,
  Card,
  CardHeader,
  Button,
  OptionBadge,
  Badge,
  Textarea,
  ConfirmDialog,
  useToast,
} from "@/components/ui";
import ActivityTimeline from "@/components/crm/ActivityTimeline";
import LeadProfileCard from "@/components/crm/LeadProfileCard";
import LeadStatusPanel from "@/components/crm/LeadStatusPanel";
import ProjectFormModal from "@/components/crm/ProjectFormModal";
import {
  getLead,
  updateLeadStatus,
  addNoteToLead,
  deleteLead,
  listProjects,
  createProject,
} from "@/services";
import { LEAD_STATUSES } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { usePageTitle } from "@/lib/hooks";
import { ArrowLeft, Trash2, Plus, FolderKanban, Eye } from "lucide-react";

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  usePageTitle("Lead Details");

  const [lead, setLead] = useState(null);
  const [leadProjects, setLeadProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);

  const refresh = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getLead(id), listProjects({ leadId: id })])
      .then(([leadRes, projRes]) => {
        if (!cancelled) {
          setLead(leadRes);
          setLeadProjects(projRes || []);
        }
      })
      .catch((cause) => {
        if (!cancelled) setError(cause);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => refresh(), [refresh]);

  async function handleDeleteLead() {
    setDeleting(true);
    try {
      await deleteLead(id);
      toast.success(`Lead "${lead.businessName}" deleted.`);
      navigate("/leads");
    } catch (cause) {
      toast.error(cause.message ?? "Could not delete lead.");
      setDeleting(false);
    }
  }

  async function handleStatusChange(status, extra) {
    setBusy(true);
    try {
      await updateLeadStatus(id, status, extra);
      toast.success("Status updated.");
      refresh();
    } catch (cause) {
      toast.error(cause.message ?? "Could not update status.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddNote(event) {
    event.preventDefault();
    if (!noteText.trim()) return;
    setBusy(true);
    try {
      const updated = await addNoteToLead(id, noteText);
      setLead(updated);
      setNoteText("");
      toast.success("Note added.");
    } catch (cause) {
      toast.error(cause.message ?? "Could not add the note.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateProject(formData) {
    await createProject({ ...formData, leadId: id });
    toast.success("Project opportunity created!");
    refresh();
  }

  if (loading) {
    return (
      <Card>
        <div className="animate-pulse space-y-4 p-6" role="status">
          <div className="h-6 w-64 rounded bg-slate-200" />
          <div className="h-4 w-40 rounded bg-slate-100" />
          <div className="h-24 w-full rounded bg-slate-100" />
        </div>
      </Card>
    );
  }

  if (error || !lead) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-sm font-semibold text-slate-900">Lead not found</h2>
        <p className="mt-1 text-xs text-slate-500">It may have been removed or the ID is invalid.</p>
        <Link to="/leads" className="mt-4 inline-block text-xs font-medium text-brand-600">
          ← Back to leads
        </Link>
      </Card>
    );
  }

  return (
    <>
      <Link
        to="/leads"
        className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft size={14} /> Back to leads
      </Link>

      <PageHeader
        title={lead.businessName}
        description={`${lead.contactPerson}${lead.location ? ` · ${lead.location}` : ""}`}
        actions={
          <div className="flex items-center gap-3">
            <OptionBadge options={LEAD_STATUSES} value={lead.status} />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowDeleteModal(true)}
              className="text-rose-600 hover:bg-rose-500/10"
            >
              <Trash2 size={14} /> Delete lead
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-2">
          <LeadProfileCard lead={lead} />
          <LeadStatusPanel lead={lead} busy={busy} onStatusChange={handleStatusChange} />
        </div>

        <div className="space-y-6 lg:col-span-3">
          {/* Project Opportunities Section */}
          <Card>
            <CardHeader
              title={`Project Opportunities (${leadProjects.length})`}
              description="A lead can have one or multiple project opportunities."
              actions={
                <Button size="sm" onClick={() => setIsProjectModalOpen(true)}>
                  <Plus size={14} /> Add Project
                </Button>
              }
            />
            {leadProjects.length > 0 ? (
              <div className="divide-y divide-slate-100 text-xs">
                {leadProjects.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-slate-50/50">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{p.projectName}</span>
                        <Badge color={p.approvalStatus === "approved" ? "emerald" : p.approvalStatus === "rejected" ? "rose" : "amber"}>
                          {p.approvalStatus.replace(/_/g, " ")}
                        </Badge>
                        <Badge color="blue">{p.projectStatus.replace(/_/g, " ")}</Badge>
                      </div>

                      <p className="text-slate-500">
                        Price: <span className="font-medium text-slate-800">{formatCurrency(p.finalAgreedPrice)}</span>
                        {p.deadline ? ` · Deadline ${p.deadline.slice(0, 10)}` : ""}
                      </p>
                    </div>

                    <Link to={`/projects/${p.id}`}>
                      <Button size="sm" variant="secondary">
                        <Eye size={13} /> View
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                No projects created for this lead yet. Click "Add Project" to create a new opportunity.
              </div>
            )}
          </Card>

          {/* Note Form */}
          <Card>
            <CardHeader title="Add a note" />
            <form onSubmit={handleAddNote} className="space-y-3 p-5">
              <Textarea
                label="Note"
                hideLabel
                placeholder="Quotation sent, call summary, client feedback..."
                rows={3}
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={busy || !noteText.trim()}>
                  Add note
                </Button>
              </div>
            </form>
          </Card>

          {/* Activity Timeline */}
          <Card>
            <CardHeader title="Activity timeline" description="Complete record of events on this lead." />
            <ActivityTimeline activities={lead.activities ?? []} />
          </Card>
        </div>
      </div>

      {/* Project Creation Modal */}
      <ProjectFormModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onSubmit={handleCreateProject}
        initialData={{ businessName: lead.businessName, service: lead.service, proposedPrice: lead.budget }}
      />

      <ConfirmDialog
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteLead}
        title={`Delete "${lead.businessName}"?`}
        message="Are you sure you want to delete this lead? This will permanently remove the lead record."
        confirmLabel={deleting ? "Deleting…" : "Delete lead"}
        danger
      />
    </>
  );
}
