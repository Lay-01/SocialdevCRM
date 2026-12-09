import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  PageHeader,
  Card,
  CardHeader,
  Button,
  Badge,
  Select,
  Textarea,
  FormField,
  EmptyState,
} from "@/components/ui";
import {
  getProject,
  updateProject,
  approveProject,
  rejectProject,
  updateProjectStatus,
  addPayment,
  addExpense,
} from "@/services";
import { formatCurrency, formatDate, formatDateTime } from "@/lib";
import { usePageTitle } from "@/lib/hooks";
import PaymentModal from "@/components/crm/PaymentModal";
import ExpenseModal from "@/components/crm/ExpenseModal";
import ProjectFormModal from "@/components/crm/ProjectFormModal";
import {
  ArrowLeft,
  DollarSign,
  Receipt,
  CheckCircle2,
  XCircle,
  Plus,
  Clock,
  Building2,
  Calendar,
  FileText,
  History,
  Pencil,
} from "lucide-react";

export default function ProjectDetail() {
  const { id } = useParams();
  usePageTitle("Project Details");

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Requirements edit state
  const [requirements, setRequirements] = useState("");
  const [isSavingScope, setIsSavingScope] = useState(false);
  const [scopeSavedMessage, setScopeSavedMessage] = useState(false);

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  function loadProject() {
    setLoading(true);
    getProject(id)
      .then((data) => {
        setProject(data || null);
        setRequirements(data?.requirements || "");
        setError(null);
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadProject();
  }, [id]);

  async function handleApprove() {
    await approveProject(id);
    loadProject();
  }

  async function handleReject() {
    const reason = prompt("Enter rejection reason (e.g. Budget Issue, Too Expensive):", "Budget Issue");
    if (reason) {
      await rejectProject(id, reason, "");
      loadProject();
    }
  }

  async function handleStatusChange(e) {
    const newStatus = e.target.value;
    await updateProjectStatus(id, newStatus);
    loadProject();
  }

  async function handleSaveScope() {
    setIsSavingScope(true);
    try {
      await updateProject(id, { requirements });
      setScopeSavedMessage(true);
      setTimeout(() => setScopeSavedMessage(false), 3000);
      loadProject();
    } finally {
      setIsSavingScope(false);
    }
  }

  async function handleAddPayment(payload) {
    await addPayment(payload);
    loadProject();
  }

  async function handleAddExpense(payload) {
    await addExpense(payload);
    loadProject();
  }

  async function handleUpdateProject(payload) {
    await updateProject(id, payload);
    setIsEditOpen(false);
    loadProject();
  }

  if (loading) {
    return (
      <Card className="p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-1/3 rounded bg-slate-100" />
          <div className="h-20 rounded bg-slate-100" />
          <div className="h-40 rounded bg-slate-100" />
        </div>
      </Card>
    );
  }

  if (error || !project) {
    return (
      <Card className="p-8 text-center text-rose-600">
        <h2 className="text-base font-semibold">Project Not Found</h2>
        <p className="mt-1 text-sm text-slate-500">{error?.message || "Invalid project ID"}</p>
        <Link to="/projects" className="mt-4 inline-block text-xs font-medium text-brand-600">
          ← Back to Projects
        </Link>
      </Card>
    );
  }

  const fin = project.financials || {};
  const serviceLabel = (project.service || "web_development").replace(/_/g, " ");

  return (
    <>
      <div className="mb-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-600"
        >
          <ArrowLeft size={14} /> Back to Projects
        </Link>
      </div>

      <PageHeader
        title={project.projectName || "Untitled Project"}
        description={`Client: ${project.businessName || "Unknown"} · Service: ${serviceLabel}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => setIsEditOpen(true)}>
              <Pencil size={14} /> Edit Details
            </Button>
            {project.approvalStatus === "pending_approval" ? (
              <>
                <Button size="sm" variant="emerald" onClick={handleApprove}>
                  <CheckCircle2 size={14} /> Approve Project
                </Button>
                <Button size="sm" variant="rose" onClick={handleReject}>
                  <XCircle size={14} /> Reject
                </Button>
              </>
            ) : null}

            <Button size="sm" variant="secondary" onClick={() => setIsExpenseModalOpen(true)}>
              <Receipt size={14} /> Add Expense
            </Button>
            <Button size="sm" onClick={() => setIsPaymentModalOpen(true)}>
              <DollarSign size={14} /> Record Payment
            </Button>
          </div>
        }
      />

      {/* Top Status Control Bar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-slate-400">Approval Status:</span>{" "}
              {project.approvalStatus === "approved" ? (
                <Badge color="emerald">Approved</Badge>
              ) : project.approvalStatus === "rejected" ? (
                <Badge color="rose">Rejected ({project.rejectionReason || "Rejected"})</Badge>
              ) : (
                <Badge color="amber">Pending Approval</Badge>
              )}
            </div>

            <div>
              <span className="text-slate-400">Payment Status:</span>{" "}
              {fin.paymentStatus === "fully_paid" ? (
                <Badge color="emerald">Fully Paid</Badge>
              ) : fin.paymentStatus === "partially_paid" ? (
                <Badge color="amber">Partially Paid</Badge>
              ) : fin.paymentStatus === "overdue" ? (
                <Badge color="rose">Overdue</Badge>
              ) : (
                <Badge color="slate">Unpaid</Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Project Execution Status:</span>
            <Select value={project.projectStatus || "not_started"} onChange={handleStatusChange} className="text-xs">
              <option value="not_started">Not Started</option>
              <option value="in_progress">In Progress</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Financial Summary Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Agreed Price</span>
          <p className="mt-1 text-lg font-bold text-slate-900">{formatCurrency(fin.finalAgreedPrice || 0)}</p>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Total Received</span>
          <p className="mt-1 text-lg font-bold text-emerald-600">{formatCurrency(fin.totalPaid || 0)}</p>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Pending Amount</span>
          <p className="mt-1 text-lg font-bold text-amber-600">{formatCurrency(fin.pendingAmount || 0)}</p>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Total Expenses</span>
          <p className="mt-1 text-lg font-bold text-rose-600">{formatCurrency(fin.totalExpenses || 0)}</p>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Expected Profit</span>
          <p className="mt-1 text-lg font-bold text-indigo-600">{formatCurrency(fin.expectedProfit || 0)}</p>
          <span className="text-[10px] text-slate-400">Agreed - Expenses</span>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500">Realized Profit</span>
          <p className="mt-1 text-lg font-bold text-brand-600">{formatCurrency(fin.realizedProfit || 0)}</p>
          <span className="text-[10px] text-slate-400">Received - Expenses</span>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Scope & Financials History */}
        <div className="space-y-6 lg:col-span-2">
          {/* Scope & Requirements */}
          <Card>
            <CardHeader
              title="Project Scope & Deliverables"
              actions={
                scopeSavedMessage ? (
                  <span className="text-xs font-medium text-emerald-600">Saved successfully!</span>
                ) : (
                  <Button size="sm" onClick={handleSaveScope} disabled={isSavingScope}>
                    {isSavingScope ? "Saving..." : "Save Scope"}
                  </Button>
                )
              }
            />
            <div className="p-5 pt-0">
              <Textarea
                rows={6}
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                placeholder="Write detailed requirements: what the client wants, required features, pages, technical specs, deliverables, included and excluded items..."
                className="font-mono text-xs"
              />
            </div>
          </Card>

          {/* Payment History */}
          <Card>
            <CardHeader
              title="Payment History"
              actions={
                <Button size="sm" variant="secondary" onClick={() => setIsPaymentModalOpen(true)}>
                  <Plus size={14} /> Record Payment
                </Button>
              }
            />
            {project.payments && project.payments.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Amount</th>
                      <th className="px-4 py-2.5 font-medium">Method</th>
                      <th className="px-4 py-2.5 font-medium">Ref / UTR</th>
                      <th className="px-4 py-2.5 font-medium">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-medium text-slate-700">{formatDate(p.paymentDate)}</td>
                        <td className="px-4 py-3 font-semibold text-emerald-600">{formatCurrency(p.amount)}</td>
                        <td className="px-4 py-3 uppercase text-slate-500">{p.paymentMethod}</td>
                        <td className="px-4 py-3 text-slate-500">{p.referenceId || "—"}</td>
                        <td className="px-4 py-3 text-slate-500">{p.notes || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                No payment transactions recorded yet. Click "Record Payment" to add advance or milestone payments.
              </div>
            )}
          </Card>

          {/* Expense History */}
          <Card>
            <CardHeader
              title="Expense History"
              actions={
                <Button size="sm" variant="secondary" onClick={() => setIsExpenseModalOpen(true)}>
                  <Plus size={14} /> Record Expense
                </Button>
              }
            />
            {project.expensesList && project.expensesList.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Category</th>
                      <th className="px-4 py-2.5 font-medium">Description</th>
                      <th className="px-4 py-2.5 font-medium">Amount</th>
                      <th className="px-4 py-2.5 font-medium">Method</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {project.expensesList.map((e) => (
                      <tr key={e.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-medium text-slate-700">{formatDate(e.expenseDate)}</td>
                        <td className="px-4 py-3 capitalize text-slate-600">{e.category}</td>
                        <td className="px-4 py-3 text-slate-800">{e.description}</td>
                        <td className="px-4 py-3 font-semibold text-rose-600">{formatCurrency(e.amount)}</td>
                        <td className="px-4 py-3 text-slate-500">{e.paymentMethod || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                No project expenses recorded yet. Track domains, hosting, freelancer costs to calculate real net profit.
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Information & Activity */}
        <div className="space-y-6">
          {/* Metadata Card */}
          <Card className="p-5 text-xs space-y-3">
            <h3 className="font-semibold text-slate-900">Project Information</h3>
            <div className="space-y-2 border-t border-slate-100 pt-3 text-slate-600">
              <div className="flex justify-between">
                <span className="text-slate-400">Client:</span>
                <span className="font-medium text-slate-800">{project.businessName || "Unknown"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Service:</span>
                <span className="capitalize text-slate-800">{serviceLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Start Date:</span>
                <span>{project.startDate ? formatDate(project.startDate) : "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Target Deadline:</span>
                <span>{project.deadline ? formatDate(project.deadline) : "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Actual Start:</span>
                <span>{project.actualStartDate ? formatDate(project.actualStartDate) : "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Actual Completion:</span>
                <span>{project.actualCompletionDate ? formatDate(project.actualCompletionDate) : "—"}</span>
              </div>
            </div>
          </Card>

          {/* Activity Timeline */}
          <Card>
            <CardHeader title="Activity History" />
            <div className="p-5 pt-0 text-xs">
              {project.activities && project.activities.length > 0 ? (
                <ul className="space-y-3">
                  {project.activities.map((act) => (
                    <li key={act.id} className="flex flex-col border-b border-slate-50 pb-2.5 last:border-0">
                      <span className="font-medium text-slate-800">{act.message}</span>
                      <span className="mt-0.5 text-[10px] text-slate-400">{formatDateTime(act.at || act.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-400">No activity recorded yet.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Modals */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onSubmit={handleAddPayment}
        projectId={project.id}
        defaultAmount={fin.pendingAmount > 0 ? fin.pendingAmount.toString() : ""}
      />

      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSubmit={handleAddExpense}
        projectId={project.id}
      />

      <ProjectFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleUpdateProject}
        initialData={project}
        leads={[]}
        clients={[]}
      />
    </>
  );
}
