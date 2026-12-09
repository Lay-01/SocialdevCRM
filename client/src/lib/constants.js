/**
 * Domain constants for the CRM.
 * Single source of truth for statuses, sources and labels so UI,
 * mock services and (later) API validation stay in sync.
 */

export const LEAD_STATUSES = [
  { value: "new", label: "New", badge: "blue" },
  { value: "contacted", label: "Contacted", badge: "cyan" },
  { value: "follow_up", label: "Follow-up", badge: "amber" },
  { value: "negotiation", label: "Negotiation", badge: "violet" },
  { value: "won", label: "Won", badge: "emerald" },
  { value: "lost", label: "Lost", badge: "rose" },
];

export const LEAD_SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "cold_email", label: "Cold Email" },
  { value: "referral", label: "Referral" },
  { value: "website", label: "Website" },
  { value: "other", label: "Other" },
];

export const FOLLOW_UP_METHODS = [
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "meeting", label: "Meeting" },
  { value: "other", label: "Other" },
];

export const LOST_REASONS = [
  { value: "too_expensive", label: "Too Expensive" },
  { value: "budget_issue", label: "Budget Issue" },
  { value: "not_interested", label: "Not Interested" },
  { value: "went_with_another_agency", label: "Went With Another Agency" },
  { value: "project_cancelled", label: "Project Cancelled" },
  { value: "no_response", label: "No Response" },
  { value: "timing_issue", label: "Timing Issue" },
  { value: "other", label: "Other" },
];

export const PRIORITIES = [
  { value: "low", label: "Low", badge: "slate" },
  { value: "medium", label: "Medium", badge: "amber" },
  { value: "high", label: "High", badge: "rose" },
];

export const PAYMENT_STATUSES = [
  { value: "unpaid", label: "Unpaid", badge: "rose" },
  { value: "partial", label: "Partial", badge: "amber" },
  { value: "paid", label: "Paid", badge: "emerald" },
];

export const PROJECT_STATUSES = [
  { value: "not_started", label: "Not Started", badge: "slate" },
  { value: "in_progress", label: "In Progress", badge: "blue" },
  { value: "on_hold", label: "On Hold", badge: "amber" },
  { value: "completed", label: "Completed", badge: "emerald" },
];

/**
 * Services offered by the agency.
 * Kept as a constant for MVP; becomes a DB table if it needs to be dynamic.
 */
export const SERVICES = [
  { value: "web_development", label: "Website Development" },
  { value: "web_design", label: "Web Design" },
  { value: "wordpress", label: "WordPress" },
  { value: "ui_ux", label: "UI/UX" },
  { value: "ai_services", label: "AI Services" },
  { value: "seo", label: "SEO" },
  { value: "social_media_management", label: "Social Media Management" },
  { value: "graphic_design", label: "Graphic Design" },
  { value: "video_editing", label: "Video Editing" },
  { value: "ads_management", label: "Ads Management" },
  { value: "branding", label: "Branding" },
  { value: "other", label: "Other" },
];

/** Lookup helper: find a constant option by its value. */
export function findOption(options, value) {
  return options.find((option) => option.value === value) ?? null;
}