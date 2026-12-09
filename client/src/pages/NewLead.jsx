import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader, useToast } from "@/components/ui";
import LeadForm from "@/components/crm/LeadForm";
import { createLead } from "@/services";
import { usePageTitle } from "@/lib/hooks";
import { ArrowLeft } from "lucide-react";

/** Screen wrapper: creates a lead through the data layer on submit. */
export default function NewLead() {
  usePageTitle("Add Lead");
  const navigate = useNavigate();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  async function handleSubmit(values) {
    setSaving(true);
    try {
      await createLead(values);
      toast.success(`Lead "${values.businessName}" created.`);
      navigate("/leads");
    } catch (cause) {
      // Field errors re-thrown so LeadForm can map them; others surfaced here.
      if (!cause?.fields) toast.error(cause.message ?? "Could not create the lead.");
      else throw cause;
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Link
        to="/leads"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft size={14} aria-hidden="true" />
        Back to leads
      </Link>
      <PageHeader title="Add Lead" description="Capture a new opportunity." />
      <LeadForm onSubmit={handleSubmit} saving={saving} submitLabel="Create lead" />
    </>
  );
}

