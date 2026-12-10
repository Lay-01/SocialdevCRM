import { useState } from "react";
import {
  Card,
  CardBody,
  Button,
  Input,
  Select,
  Textarea,
} from "@/components/ui";
import { LEAD_SOURCES, PRIORITIES, SERVICES } from "@/lib/constants";

const INITIAL_FORM = {
  businessName: "",
  contactPerson: "",
  countryCode: "+91",
  phone: "",
  email: "",
  website: "",
  location: "",
  service: SERVICES[0].value,
  source: LEAD_SOURCES[0].value,
  budget: "",
  priority: "medium",
  notes: "",
};

const COUNTRY_CODES = [
  { value: "+91", label: "India (+91)" },
  { value: "+1", label: "USA / Canada (+1)" },
  { value: "+44", label: "United Kingdom (+44)" },
  { value: "+61", label: "Australia (+61)" },
  { value: "+81", label: "Japan (+81)" },
  { value: "+65", label: "Singapore (+65)" },
  { value: "+86", label: "China (+86)" },
  { value: "+971", label: "UAE (+971)" },
  { value: "+27", label: "South Africa (+27)" },
];

/** Strip everything but digits for WhatsApp links (wa.me needs raw digits). */
function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

/** Client-side validation mirrors the server rules (defense in depth). */
function validate(form) {
  const errors = {};
  if (!form.businessName.trim()) errors.businessName = "Business name is required.";
  if (!form.contactPerson.trim()) errors.contactPerson = "Contact person is required.";
  if (!form.phone.trim()) errors.phone = "Phone is required.";
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = "Enter a valid email address.";
  }
  if (form.budget !== "" && (Number.isNaN(Number(form.budget)) || Number(form.budget) < 0)) {
    errors.budget = "Budget must be a positive number.";
  }
  return errors;
}

/**
 * Create/edit lead form. Owns field state and validation; persistence is
 * delegated to the parent via `onSubmit(values)`.
 */
export default function LeadForm({ onSubmit, saving = false, submitLabel = "Save" }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});

  function updateField(field) {
    return (event) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
      setFieldErrors((current) => ({ ...current, [field]: undefined }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = validate(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    try {
      // countryCode is a UI-only field merged into `phone`; it must not be
      // sent to the API (the server schema is strict and rejects it).
      const { countryCode, ...fields } = form;
      const values = {
        ...fields,
        phone: `${countryCode}${digitsOnly(form.phone)}`,
      };
      await onSubmit(values);
    } catch (cause) {
      if (cause?.fields) setFieldErrors(cause.fields);
      else throw cause;
    }
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-slate-900">
              Business details
            </legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Business name"
                required
                autoComplete="organization"
                value={form.businessName}
                onChange={updateField("businessName")}
                error={fieldErrors.businessName}
              />
              <Input
                label="Contact person"
                required
                autoComplete="name"
                value={form.contactPerson}
                onChange={updateField("contactPerson")}
                error={fieldErrors.contactPerson}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Country code"
                  required
                  value={form.countryCode}
                  onChange={updateField("countryCode")}
                  options={COUNTRY_CODES}
                />
                <Input
                  label="Phone"
                  required
                  type="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={updateField("phone")}
                  error={fieldErrors.phone}
                  placeholder="e.g. 98765 43210"
                />
              </div>
              <Input
                label="Email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={updateField("email")}
                error={fieldErrors.email}
              />
              <Input
                label="Website"
                type="url"
                placeholder="https://…"
                value={form.website}
                onChange={updateField("website")}
              />
              <Input
                label="Location"
                value={form.location}
                onChange={updateField("location")}
              />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-slate-900">
              Opportunity
            </legend>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Service interested in"
                value={form.service}
                onChange={updateField("service")}
                options={SERVICES}
              />
              <Select
                label="Lead source"
                value={form.source}
                onChange={updateField("source")}
                options={LEAD_SOURCES}
              />
              <Input
                label="Estimated budget (₹)"
                type="number"
                min="0"
                inputMode="numeric"
                value={form.budget}
                onChange={updateField("budget")}
                error={fieldErrors.budget}
              />
              <Select
                label="Priority"
                value={form.priority}
                onChange={updateField("priority")}
                options={PRIORITIES}
              />
            </div>
            <Textarea
              label="Notes"
              hint="What does the prospect need? Context for future follow-ups."
              value={form.notes}
              onChange={updateField("notes")}
            />
          </fieldset>

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" type="button" onClick={() => window.history.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : submitLabel}
            </Button>
          </footer>
        </form>
      </CardBody>
    </Card>
  );
}
