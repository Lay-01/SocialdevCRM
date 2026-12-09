import { Card, CardHeader } from "@/components/ui";
import {
  SERVICES,
  LEAD_SOURCES,
} from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import {
  Building2,
  Mail,
  MapPin,
  Phone,
  Globe,
  CalendarDays,
  Tag,
} from "lucide-react";

function InfoRow({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3 px-5 py-3">
      <Icon size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <div className="break-words text-sm text-slate-800">{children}</div>
      </div>
    </div>
  );
}

/** Read-only lead profile: contact details and opportunity summary. */
export default function LeadProfileCard({ lead }) {
  return (
    <Card>
      <CardHeader title="Contact information" />
      <div className="divide-y divide-slate-50 py-1">
        <InfoRow icon={Phone} label="Phone">{lead.phone}</InfoRow>
        <InfoRow icon={Mail} label="Email">
          {lead.email ? (
            <a href={`mailto:${lead.email}`} className="text-brand-600 hover:text-brand-700">
              {lead.email}
            </a>
          ) : (
            "—"
          )}
        </InfoRow>
        <InfoRow icon={Globe} label="Website">
          {lead.website ? (
            // External link opens safely in a new tab
            <a
              href={lead.website}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 hover:text-brand-700"
            >
              {lead.website.replace(/^https?:\/\//, "")}
            </a>
          ) : (
            "—"
          )}
        </InfoRow>
        <InfoRow icon={MapPin} label="Location">{lead.location || "—"}</InfoRow>
        <InfoRow icon={Tag} label="Service interested in">
          {findLabel(SERVICES, lead.service)}
        </InfoRow>
        <InfoRow icon={Building2} label="Source">
          {findLabel(LEAD_SOURCES, lead.source)}
        </InfoRow>
        <InfoRow icon={CalendarDays} label="Estimated budget">
          <span className="font-semibold tabular-nums">{formatCurrency(lead.budget)}</span>
        </InfoRow>
      </div>
    </Card>
  );
}

function findLabel(options, value) {
  return options.find((option) => option.value === value)?.label ?? value;
}
