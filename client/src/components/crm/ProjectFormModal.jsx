import { useState, useEffect } from "react";
import { Modal, Button, Input, Select, Textarea, FormField } from "@/components/ui";
import { SERVICES } from "@/lib/constants";

const initialValues = {
  projectName: "",
  businessName: "",
  service: "web_development",
  estimatedBudget: "",
  proposedPrice: "",
  discount: "0",
  additionalCharges: "0",
  finalAgreedPrice: "",
  startDate: new Date().toISOString().slice(0, 10),
  deadline: "",
  description: "",
  requirements: "",
  notes: "",
  approvalStatus: "pending_approval",
  projectStatus: "not_started",
};

export default function ProjectFormModal({ isOpen, onClose, onSubmit, initialData = null, leads = [], clients = [] }) {
  const [form, setForm] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialData) {
      setForm({
        projectName: initialData.projectName || "",
        businessName: initialData.businessName || "",
        service: initialData.service || "web_development",
        estimatedBudget: initialData.estimatedBudget || "",
        proposedPrice: initialData.proposedPrice || "",
        discount: initialData.discount || "0",
        additionalCharges: initialData.additionalCharges || "0",
        finalAgreedPrice: initialData.finalAgreedPrice || "",
        startDate: initialData.startDate ? initialData.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
        deadline: initialData.deadline ? initialData.deadline.slice(0, 10) : "",
        description: initialData.description || "",
        requirements: initialData.requirements || "",
        notes: initialData.notes || "",
        approvalStatus: initialData.approvalStatus || "pending_approval",
        projectStatus: initialData.projectStatus || "not_started",
      });
      setSelectedLeadId(initialData.leadId || "");
      setSelectedClientId(initialData.clientId || "");
    } else {
      setForm(initialValues);
      setSelectedLeadId("");
      setSelectedClientId("");
    }
    setErrors({});
  }, [initialData, isOpen]);

  // Auto-calculate final agreed price when proposed, discount, or additional charges change
  function handlePriceChange(field, val) {
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      const proposed = Number(field === "proposedPrice" ? val : prev.proposedPrice) || 0;
      const disc = Number(field === "discount" ? val : prev.discount) || 0;
      const add = Number(field === "additionalCharges" ? val : prev.additionalCharges) || 0;
      const finalPrice = Math.max(proposed - disc + add, 0);
      return {
        ...next,
        finalAgreedPrice: finalPrice.toString(),
      };
    });
  }

  function handleLeadSelect(e) {
    const leadId = e.target.value;
    setSelectedLeadId(leadId);
    if (leadId) {
      const lead = leads.find((l) => l.id === leadId);
      if (lead) {
        setForm((prev) => ({
          ...prev,
          businessName: lead.businessName,
          service: lead.service || prev.service,
          estimatedBudget: lead.budget ? lead.budget.toString() : prev.estimatedBudget,
          proposedPrice: lead.budget ? lead.budget.toString() : prev.proposedPrice,
          finalAgreedPrice: lead.budget ? lead.budget.toString() : prev.finalAgreedPrice,
        }));
      }
    }
  }

  function handleClientSelect(e) {
    const clientId = e.target.value;
    setSelectedClientId(clientId);
    if (clientId) {
      const client = clients.find((c) => c.id === clientId);
      if (client) {
        setForm((prev) => ({
          ...prev,
          businessName: client.businessName,
        }));
      }
    }
  }

  function resetForm() {
    setForm(initialValues);
    setSelectedLeadId("");
    setSelectedClientId("");
    setErrors({});
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.projectName.trim()) errs.projectName = "Project name is required";
    if (!form.businessName.trim()) errs.businessName = "Business name is required";
    if (!form.finalAgreedPrice || Number(form.finalAgreedPrice) < 0) {
      errs.finalAgreedPrice = "Agreed price must be a valid non-negative number";
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        ...form,
        leadId: selectedLeadId || null,
        clientId: selectedClientId || null,
        estimatedBudget: Number(form.estimatedBudget) || 0,
        proposedPrice: Number(form.proposedPrice) || 0,
        discount: Number(form.discount) || 0,
        additionalCharges: Number(form.additionalCharges) || 0,
        finalAgreedPrice: Number(form.finalAgreedPrice) || 0,
      });
      onClose();
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? "Edit Project" : "New Project Opportunity"}
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errors.submit ? (
          <div className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300">{errors.submit}</div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Project Name" error={errors.projectName} required>
            <Input
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              placeholder="e.g. Website Development"
            />
          </FormField>

          <FormField label="Business Name" error={errors.businessName} required>
            <Input
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              placeholder="e.g. ABC Restaurant"
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {leads.length > 0 ? (
            <FormField label="Link to Lead (Optional)">
              <Select value={selectedLeadId} onChange={handleLeadSelect}>
                <option value="">-- None --</option>
                {leads.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.businessName} ({l.contactPerson})
                  </option>
                ))}
              </Select>
            </FormField>
          ) : null}

          {clients.length > 0 ? (
            <FormField label="Link to Client (Optional)">
              <Select value={selectedClientId} onChange={handleClientSelect}>
                <option value="">-- None --</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.businessName}
                  </option>
                ))}
              </Select>
            </FormField>
          ) : null}

          <FormField label="Service">
            <Select
              value={form.service}
              onChange={(e) => setForm({ ...form, service: e.target.value })}
            >
              {SERVICES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        {/* Budget & Price Calculation */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Project Financials & Pricing
          </h4>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <FormField label="Estimated Budget (₹)">
              <Input
                type="number"
                value={form.estimatedBudget}
                onChange={(e) => setForm({ ...form, estimatedBudget: e.target.value })}
                placeholder="40000"
              />
            </FormField>

            <FormField label="Proposed Price (₹)">
              <Input
                type="number"
                value={form.proposedPrice}
                onChange={(e) => handlePriceChange("proposedPrice", e.target.value)}
                placeholder="50000"
              />
            </FormField>

            <FormField label="Discount (₹)">
              <Input
                type="number"
                value={form.discount}
                onChange={(e) => handlePriceChange("discount", e.target.value)}
                placeholder="5000"
              />
            </FormField>

            <FormField label="Final Agreed Price (₹)" error={errors.finalAgreedPrice} required>
              <Input
                type="number"
                value={form.finalAgreedPrice}
                onChange={(e) => setForm({ ...form, finalAgreedPrice: e.target.value })}
                placeholder="45000"
                className="font-semibold text-emerald-300"
              />
            </FormField>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Start Date">
            <Input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
          </FormField>

          <FormField label="Expected Completion Date (Deadline)">
            <Input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Approval Status">
            <Select
              value={form.approvalStatus}
              onChange={(e) => setForm({ ...form, approvalStatus: e.target.value })}
            >
              <option value="pending_approval">Pending Approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </Select>
          </FormField>

          <FormField label="Project Execution Status">
            <Select
              value={form.projectStatus}
              onChange={(e) => setForm({ ...form, projectStatus: e.target.value })}
            >
              <option value="not_started">Not Started</option>
              <option value="in_progress">In Progress</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </FormField>
        </div>

        <FormField label="Project Scope & Technical Requirements (Detailed Specs)">
          <Textarea
            rows={4}
            value={form.requirements}
            onChange={(e) => setForm({ ...form, requirements: e.target.value })}
            placeholder="Describe what the client wants, required features, pages, technical specs, deliverables, included and excluded items..."
          />
        </FormField>

        <FormField label="Internal Notes">
          <Textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Special instructions, client preferences, reminder notes..."
          />
        </FormField>

        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={resetForm}>
            Reset Form
          </Button>

          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : initialData ? "Update Project" : "Create Project"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
