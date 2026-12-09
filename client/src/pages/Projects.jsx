import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Input,
  Select,
  EmptyState,
  Modal,
  Textarea,
  FormField,
  useToast,
} from "@/components/ui";
import {
  listProjects,
  createProject,
  updateProject,
  approveProject,
  rejectProject,
  deleteProject,
  listLeads,
  listClients,
} from "@/services";
import { SERVICES, formatCurrency, formatDate } from "@/lib";
import { usePageTitle } from "@/lib/hooks";
import ProjectFormModal from "@/components/crm/ProjectFormModal";
import ReportMenu from "@/components/crm/ReportMenu";
import ResetDataButton from "@/components/crm/ResetDataButton";
import {
  Plus,
  Search,
  RotateCcw,
  FolderKanban,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  Trash2,
  Pencil,
} from "lucide-react";
import { usePermissions } from "@/lib/permissions";

const TAB_OPTIONS = [
  { id: "all", label: "All Projects" },
  { id: "pending_approval", label: "Pending Approval" },
  { id: "approved", label: "Approved Projects" },
  { id: "active", label: "Active Projects" },
  { id: "completed", label: "Completed Projects" },
  { id: "rejected", label: "Rejected Projects" },
  { id: "cancelled", label: "Cancelled Projects" },
];

export default function Projects() {
  usePageTitle("Projects");
  const toast = useToast();
  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState("all");
  const [projects, setProjects] = useState([]);
  const [leads, setLeads] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter States
  const [search, setSearch] = useState("");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("all");

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [rejectingProject, setRejectingProject] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectNotes, setRejectNotes] = useState("");

  function loadData() {
    setLoading(true);
    Promise.all([
      listProjects({ section: activeTab }),
      listLeads(),
      listClients(),
    ])
      .then(([projData, leadData, clientData]) => {
        setProjects(projData || []);
        setLeads(leadData?.items || leadData || []);
        setClients(clientData || []);
        setError(null);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
  }, [activeTab]);

  function resetFilters() {
    setSearch("");
    setServiceFilter("all");
    setPaymentStatusFilter("all");
  }

  // Filtered projects
  const filteredProjects = projects.filter((p) => {
    if (!p) return false;
    if (search.trim()) {
      const term = search.toLowerCase();
      const matchName = p.projectName?.toLowerCase()?.includes(term) || false;
      const matchBusiness = p.businessName?.toLowerCase()?.includes(term) || false;
      if (!matchName && !matchBusiness) return false;
    }
    if (serviceFilter !== "all" && p.service !== serviceFilter) return false;
    if (paymentStatusFilter !== "all" && p.paymentStatus !== paymentStatusFilter) return false;
    return true;
  });

  async function handleCreateProject(formData) {
    try {
      await createProject(formData);
      toast.success(`Project "${formData.projectName || "New project"}" created`);
      loadData();
    } catch (err) {
      toast.error(err.message || "Failed to create the project.");
      throw err;
    }
  }

  async function handleUpdateProject(formData) {
    try {
      await updateProject(editingProject.id, formData);
      toast.success(`Project "${formData.projectName || editingProject.projectName}" updated`);
      setEditingProject(null);
      loadData();
    } catch (err) {
      toast.error(err.message || "Failed to update the project.");
      throw err;
    }
  }

  function openEdit(project) {
    setEditingProject(project);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingProject(null);
  }

  async function handleDelete(project) {
    const confirmed = window.confirm(
      `Delete project "${project.projectName || "Untitled Project"}"? This cannot be undone.`
    );
    if (!confirmed) return;
    try {
      await deleteProject(project.id);
      toast.success(`Project "${project.projectName || "Untitled Project"}" deleted`);
      setProjects((current) => current.filter((item) => item.id !== project.id));
    } catch (err) {
      toast.error(err?.message || "Failed to delete the project.");
    }
  }

  async function handleApprove(id) {
    try {
      await approveProject(id);
      loadData();
    } catch (err) {
      alert(err.message || "Failed to approve the project.");
    }
  }

  async function handleConfirmReject() {
    if (!rejectingProject) return;
    try {
      await rejectProject(rejectingProject.id, rejectReason, rejectNotes);
      setRejectingProject(null);
      setRejectReason("");
      setRejectNotes("");
      loadData();
    } catch (err) {
      alert(err.message || "Failed to reject the project.");
    }
  }

  function getApprovalBadge(status) {
    switch (status) {
      case "approved":
        return <Badge color="emerald">Approved</Badge>;
      case "rejected":
        return <Badge color="rose">Rejected</Badge>;
      default:
        return <Badge color="amber">Pending Approval</Badge>;
    }
  }

  function getStatusBadge(status) {
    switch (status) {
      case "in_progress":
        return <Badge color="blue">In Progress</Badge>;
      case "completed":
        return <Badge color="emerald">Completed</Badge>;
      case "on_hold":
        return <Badge color="amber">On Hold</Badge>;
      case "cancelled":
        return <Badge color="rose">Cancelled</Badge>;
      default:
        return <Badge color="slate">Not Started</Badge>;
    }
  }

  function getPaymentBadge(status) {
    switch (status) {
      case "fully_paid":
        return <Badge color="emerald">Fully Paid</Badge>;
      case "partially_paid":
        return <Badge color="amber">Partially Paid</Badge>;
      case "overdue":
        return <Badge color="rose">Overdue</Badge>;
      default:
        return <Badge color="slate">Unpaid</Badge>;
    }
  }

  return (
    <>
      <PageHeader
        title="Project Management"
        description="Manage project opportunities, approvals, execution stages, and itemized payment tracking."
        actions={
          <div className="flex items-center gap-2">
            <ReportMenu sections={["projects", "pipeline", "complete"]} />
            <ResetDataButton onReset={() => window.location.reload()} />
            <Button onClick={() => setIsFormOpen(true)} disabled={!can("projects", "write")}>
              <Plus size={16} /> New Project
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap items-center gap-1 border-b border-slate-200 pb-2">
        {TAB_OPTIONS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? "bg-white text-black shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Filter Bar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search projects or clients..."
                className="pl-9 text-xs"
              />
            </div>

            <Select
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">All Services</option>
              {SERVICES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>

            <Select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="text-xs"
            >
              <option value="all">All Payment Statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partially_paid">Partially Paid</option>
              <option value="fully_paid">Fully Paid</option>
              <option value="overdue">Overdue</option>
            </Select>
          </div>

          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset Filters
          </Button>
        </div>
      </Card>

      {/* Content */}
      {loading ? (
        <Card className="p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-6 w-1/4 rounded bg-slate-100" />
            <div className="h-16 rounded bg-slate-100" />
            <div className="h-16 rounded bg-slate-100" />
          </div>
        </Card>
      ) : error ? (
        <Card className="p-8 text-center text-rose-600">
          <p>Failed to load projects: {error.message}</p>
        </Card>
      ) : filteredProjects.length === 0 ? (
        <Card>
          <EmptyState
            icon={FolderKanban}
            title="No projects found"
            description="Create a project opportunity or adjust your filter parameters."
            action={
              can("projects", "write") ? (
                <Button size="sm" onClick={() => setIsFormOpen(true)}>
                  <Plus size={14} /> Create Project
                </Button>
              ) : null
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredProjects.map((project) => {
            const fin = project.financials || {};
            return (
              <Card key={project.id} className="p-5 hover:border-slate-300">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/projects/${project.id}`}
                        className="text-base font-semibold text-slate-900 hover:text-brand-600"
                      >
                        {project.projectName || "Untitled Project"}
                      </Link>
                      {getApprovalBadge(project.approvalStatus)}
                      {getStatusBadge(project.projectStatus)}
                      {getPaymentBadge(project.paymentStatus)}
                    </div>
                    <p className="text-xs text-slate-500">
                      Client: <span className="font-medium text-slate-700">{project.businessName || "Unknown"}</span>
                      {project.startDate ? ` · Started ${formatDate(project.startDate)}` : ""}
                      {project.deadline ? ` · Deadline ${formatDate(project.deadline)}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {project.approvalStatus === "pending_approval" ? (
                      <>
                        <Button
                          size="sm"
                          variant="emerald"
                          onClick={() => handleApprove(project.id)}
                        >
                          <CheckCircle2 size={14} /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="rose"
                          onClick={() => {
                            setRejectingProject(project);
                            setRejectReason("Budget Issue");
                          }}
                        >
                          <XCircle size={14} /> Reject
                        </Button>
                      </>
                    ) : null}

                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!can("projects", "write")}
                      onClick={() => openEdit(project)}
                      aria-label={`Edit ${project.projectName || "project"}`}
                    >
                      <Pencil size={14} /> Edit
                    </Button>

                    <Link to={`/projects/${project.id}`}>
                      <Button size="sm" variant="secondary">
                        <Eye size={14} /> Details
                      </Button>
                    </Link>

                    <Button
                      size="sm"
                      variant="rose"
                      disabled={!can("projects", "delete")}
                      onClick={() => handleDelete(project)}
                      aria-label={`Delete ${project.projectName || "project"}`}
                    >
                      <Trash2 size={14} /> Delete
                    </Button>
                  </div>
                </div>

                {/* Financial Overview Grid */}
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-6 text-xs">
                  <div>
                    <span className="text-slate-400">Agreed Price</span>
                    <p className="font-semibold text-slate-900">{formatCurrency(fin.finalAgreedPrice || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Paid Amount</span>
                    <p className="font-semibold text-emerald-600">{formatCurrency(fin.totalPaid || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Pending</span>
                    <p className="font-semibold text-amber-600">{formatCurrency(fin.pendingAmount || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Expenses</span>
                    <p className="font-semibold text-rose-600">{formatCurrency(fin.totalExpenses || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Expected Profit</span>
                    <p className="font-semibold text-indigo-600">{formatCurrency(fin.expectedProfit || 0)}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Realized Profit</span>
                    <p className="font-semibold text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Form Modal */}
      <ProjectFormModal
        isOpen={isFormOpen}
        onClose={closeForm}
        onSubmit={editingProject ? handleUpdateProject : handleCreateProject}
        initialData={editingProject}
        leads={leads}
        clients={clients}
      />

      {/* Rejection Modal */}
      <Modal
        isOpen={Boolean(rejectingProject)}
        onClose={() => setRejectingProject(null)}
        title="Reject Project Opportunity"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Rejecting a project preserves the record for historical reporting. It will not delete the lead or client record.
          </p>

          <FormField label="Rejection Reason" required>
            <Select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}>
              <option value="Too Expensive">Too Expensive</option>
              <option value="Budget Issue">Budget Issue</option>
              <option value="Not Interested">Not Interested</option>
              <option value="Went With Another Agency">Went With Another Agency</option>
              <option value="Project Cancelled">Project Cancelled</option>
              <option value="No Response">No Response</option>
              <option value="Timing Issue">Timing Issue</option>
              <option value="Other">Other</option>
            </Select>
          </FormField>

          <FormField label="Rejection Notes">
            <Textarea
              rows={3}
              value={rejectNotes}
              onChange={(e) => setRejectNotes(e.target.value)}
              placeholder="Explain why the project was rejected..."
            />
          </FormField>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <Button variant="secondary" onClick={() => setRejectingProject(null)}>
              Cancel
            </Button>
            <Button variant="rose" onClick={handleConfirmReject}>
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
