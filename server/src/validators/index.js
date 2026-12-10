import { z } from "zod";
import { MODULE_KEYS, PERMISSION_LEVELS } from "../config/modules.js";

/**
 * Zod schemas — the single source of truth for write-path validation.
 * Values mirror client/src/lib/constants.js; keep both in sync.
 */

const LEAD_STATUS_VALUES = ["new", "contacted", "follow_up", "negotiation", "won", "lost"];
const PRIORITY_VALUES = ["low", "medium", "high"];
const SOURCE_VALUES = ["instagram", "linkedin", "whatsapp", "cold_email", "referral", "website", "other"];
const SERVICE_VALUES = [
  "social_media_management",
  "web_development",
  "web_design",
  "wordpress",
  "ui_ux",
  "ai_services",
  "seo",
  "graphic_design",
  "video_editing",
  "ads_management",
  "branding",
  "other",
];
const LOST_REASON_VALUES = [
  "too_expensive",
  "budget_issue",
  "not_interested",
  "went_with_another_agency",
  "project_cancelled",
  "no_response",
  "timing_issue",
  "other",
];
const METHOD_VALUES = ["call", "whatsapp", "email", "instagram", "linkedin", "meeting", "other"];
const PAYMENT_STATUS_VALUES = ["unpaid", "partial", "paid"];
const PROJECT_STATUS_VALUES = ["not_started", "in_progress", "on_hold", "completed"];

const optionalText = z
  .string()
  .trim()
  .max(500)
  .transform((value) => (value.length > 0 ? value : null))
  .nullish();

const money = z.coerce.number().min(0, "Must be a positive number").max(1_000_000_000);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
  altcha: z.string().trim().min(20, "Please complete the security check."),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  resetToken: z.string().trim().min(1, "Reset token is required."),
  newPassword: z.string().min(6, "Password must be at least 6 characters long."),
});


export const listLeadsQuerySchema = z.object({
  search: z.string().trim().max(200).optional().default(""),
  status: z.enum(["all", ...LEAD_STATUS_VALUES]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(8),
  sortBy: z
    .enum(["createdAt", "businessName", "budget", "status", "nextFollowUpAt"])
    .optional()
    .default("createdAt"),
  sortDir: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const createLeadSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required.").max(200),
  contactPerson: z.string().trim().min(1, "Contact person is required.").max(120),
  phone: z.string().trim().min(1, "Phone is required.").max(30),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .optional()
    .or(z.literal(""))
    .transform((value) => (value ? value : null)),
  website: optionalText,
  location: optionalText,
  service: z.enum(SERVICE_VALUES).optional().default("other"),
  source: z.enum(SOURCE_VALUES).optional().default("other"),
  budget: money.optional().default(0),
  priority: z.enum(PRIORITY_VALUES).optional().default("medium"),
  notes: optionalText,
  nextFollowUpAt: z.coerce.date().nullish(),
}).strict();

export const updateLeadStatusSchema = z
  .object({
    status: z.enum(LEAD_STATUS_VALUES, { message: "Invalid status" }),
    // Required when transitioning to lost:
    lostReason: z.enum(LOST_REASON_VALUES).nullish(),
    lostNotes: optionalText,
    // Accepted when transitioning to won (client record creation):
    projectName: z.string().trim().max(200).optional(),
    projectValue: money.optional(),
    startDate: z.coerce.date().optional(),
    deadline: z.coerce.date().nullish(),
  })
  .superRefine((value, context) => {
    if (value.status === "lost" && !value.lostReason) {
      context.addIssue({
        code: "custom",
        path: ["lostReason"],
        message: "Lost reason is required",
      });
    }
  });

export const updateLeadSchema = createLeadSchema.partial();

export const addNoteSchema = z.object({
  message: z.string().trim().min(1, "Note cannot be empty").max(2000),
});

const followUpBaseSchema = z.object({
  // "" / null from "no selection" UIs is treated as absent:
  leadId: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.string().uuid("A valid lead is required").nullable().optional()
  ),
  clientId: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.string().uuid("A valid client is required").nullable().optional()
  ),
  projectId: z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.string().uuid("A valid project is required").nullable().optional()
  ),
  at: z.coerce.date({ message: "Date/time is required" }),
  time: z.string().trim().max(60).optional().default(""),
  method: z.enum(METHOD_VALUES).optional().default("call"),
  notes: z.string().trim().max(500).optional().default(""),
});

// A follow-up must be attached to something — lead, client, or project.
export const scheduleFollowUpSchema = followUpBaseSchema.refine(
  (value) => Boolean(value.leadId || value.clientId || value.projectId),
  { message: "Select a related lead, client, or project", path: ["leadId"] }
);

export const updateFollowUpSchema = followUpBaseSchema
  .partial()
  .extend({
    status: z.enum(["cancelled"]).optional(),
    completed: z.boolean().optional(),
  })
  .refine(
    (value) =>
      Object.values(value).some((field) => field !== undefined && field !== null),
    { message: "No changes provided" }
  );

export const updateClientSchema = z
  .object({
    projectName: z.string().trim().min(1).max(200).optional(),
    deadline: z.coerce.date().nullish(),
    value: money.optional(),
    received: money.optional(),
    expenses: money.optional(),
    paymentStatus: z.enum(PAYMENT_STATUS_VALUES).optional(),
    projectStatus: z.enum(PROJECT_STATUS_VALUES).optional(),
  })
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined && field !== null),
    { message: "No changes provided" }
  );

export const analyticsQuerySchema = z.object({
  periodDays: z.coerce.number().int().min(1).max(3650).nullish(),
});

/* ------------------------------ Team & Users ------------------------------ */

const permissionsSchema = z.object(
  Object.fromEntries(
    MODULE_KEYS.map((key) => [key, z.enum(PERMISSION_LEVELS).optional()])
  )
);

const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.")
  .regex(/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/, "Password must contain at least one special character.");

export const createUserSchema = z.object({
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: strongPassword,
  permissions: permissionsSchema.optional().default({}),
  tags: z.string().trim().max(500).optional().default(""),
}).strict();

export const updateUserSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    isActive: z.boolean().optional(),
    permissions: permissionsSchema.optional(),
    tags: z.string().trim().max(500).optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.isActive !== undefined ||
      value.permissions !== undefined ||
      value.tags !== undefined,
    { message: "No changes provided" }
  );

export const resetUserPasswordSchema = z.object({
  newPassword: strongPassword,
}).strict();
