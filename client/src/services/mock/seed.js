/**
 * Seed dataset for the mock API.
 * Shapes mirror the future Supabase rows 1:1 so swapping in the real
 * backend later requires no UI changes.
 */
import { SERVICES, LEAD_SOURCES } from "@/lib/constants";

const daysAgo = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

const daysAhead = (n, hour = 11) => daysAgo(-n, hour);

let activitySeq = 1;
function activity(leadId, message, agoDays, hour = 9) {
  return { id: `act_${activitySeq++}`, leadId, message, at: daysAgo(agoDays, hour) };
}

let leadSeq = 1;
function makeLead(overrides) {
  const id = `lead_${leadSeq++}`;
  return {
    id,
    businessName: "",
    contactPerson: "",
    phone: "",
    email: "",
    website: "",
    location: "",
    service: SERVICES[0].value,
    source: LEAD_SOURCES[0].value,
    budget: 0,
    status: "new",
    priority: "medium",
    nextFollowUpAt: null,
    lostReason: null,
    lostNotes: null,
    createdAt: daysAgo(30),
    activities: [],
    ...overrides,
  };
}

export const seedLeads = [
  makeLead({
    businessName: "Chai Sutta Bar Franchise – Indore",
    contactPerson: "Rohit Malviya",
    phone: "+91 98260 11223",
    email: "rohit@chaisuttabar-indore.in",
    website: "https://chaisuttabar-indore.in",
    location: "Indore, MP",
    service: "social_media_management",
    source: "instagram",
    budget: 25000,
    status: "new",
    priority: "high",
    createdAt: daysAgo(1),
    activities: [activity("lead_1", "Lead created", 1)],
  }),
  makeLead({
    businessName: "FitZone Gym",
    contactPerson: "Sameer Deshmukh",
    phone: "+91 90211 44556",
    email: "owner@fitzonegym.in",
    website: "",
    location: "Pune, MH",
    service: "ads_management",
    source: "whatsapp",
    budget: 40000,
    status: "contacted",
    priority: "high",
    nextFollowUpAt: daysAhead(1),
    createdAt: daysAgo(4),
    activities: [
      activity("lead_2", "Lead created", 4),
      activity("lead_2", "Intro call completed — interested in Meta ads", 3),
    ],
  }),
  makeLead({
    businessName: "Bake & Bloom Bakery",
    contactPerson: "Priya Nair",
    phone: "+91 99870 33445",
    email: "hello@bakeandbloom.co",
    website: "https://bakeandbloom.co",
    location: "Mumbai, MH",
    service: "graphic_design",
    source: "referral",
    budget: 18000,
    status: "follow_up",
    priority: "medium",
    nextFollowUpAt: daysAhead(0, 16),
    createdAt: daysAgo(7),
    activities: [
      activity("lead_3", "Lead created", 7),
      activity("lead_3", "Quotation sent for festival packaging design", 5),
    ],
  }),
  makeLead({
    businessName: "TechNest Software Training",
    contactPerson: "Arvind Swamy",
    phone: "+91 91234 55667",
    email: "arvind@technesttraining.com",
    website: "https://technesttraining.com",
    location: "Bangalore, KA",
    service: "web_development",
    source: "linkedin",
    budget: 85000,
    status: "negotiation",
    priority: "high",
    nextFollowUpAt: daysAhead(2),
    createdAt: daysAgo(12),
    activities: [
      activity("lead_4", "Lead created", 12),
      activity("lead_4", "Requirements call — needs LMS website", 10),
      activity("lead_4", "Proposal revised; negotiating timeline", 6, 15),
    ],
  }),
  makeLead({
    businessName: "GreenLeaf Organics",
    contactPerson: "Meera Kapoor",
    phone: "+91 98111 22334",
    email: "meera@greenleaforganics.in",
    website: "https://greenleaforganics.in",
    location: "Delhi",
    service: "social_media_management",
    source: "website",
    budget: 30000,
    status: "won",
    priority: "medium",
    createdAt: daysAgo(35),
    activities: [
      activity("lead_5", "Lead created", 35),
      activity("lead_5", "Deal won 🎉 — 6-month retainer signed", 20),
    ],
  }),
  makeLead({
    businessName: "UrbanNest Interiors",
    contactPerson: "Karan Bhatia",
    phone: "+91 98990 77665",
    email: "karan@urbannestinteriors.com",
    website: "",
    location: "Gurugram, HR",
    service: "branding",
    source: "instagram",
    budget: 60000,
    status: "won",
    priority: "high",
    createdAt: daysAgo(50),
    activities: [
      activity("lead_6", "Lead created", 50),
      activity("lead_6", "Deal won — branding package", 38),
    ],
  }),
  makeLead({
    businessName: "Spice Route Restaurant",
    contactPerson: "Fatima Sheikh",
    phone: "+91 97456 88990",
    email: "fatima@spicerouterestaurant.in",
    website: "",
    location: "Hyderabad, TS",
    service: "video_editing",
    source: "cold_email",
    budget: 22000,
    status: "lost",
    priority: "low",
    lostReason: "too_expensive",
    lostNotes: "Wanted monthly reels editing under ₹8k/month.",
    createdAt: daysAgo(28),
    activities: [
      activity("lead_7", "Lead created", 28),
      activity("lead_7", "Lost — too expensive", 21),
    ],
  }),
  makeLead({
    businessName: "Dr. Shah's Dental Clinic",
    contactPerson: "Dr. Anish Shah",
    phone: "+91 99332 11009",
    email: "clinic@drshahdental.in",
    website: "",
    location: "Surat, GJ",
    service: "seo",
    source: "whatsapp",
    budget: 15000,
    status: "lost",
    priority: "low",
    lostReason: "no_response",
    lostNotes: "Stopped replying after first quotation.",
    createdAt: daysAgo(40),
    activities: [
      activity("lead_8", "Lead created", 40),
      activity("lead_8", "Lost — no response", 30),
    ],
  }),
  makeLead({
    businessName: "Vastraa Ethnic Wear",
    contactPerson: "Neha Agarwal",
    phone: "+91 87690 44332",
    email: "neha@vastraa.in",
    website: "https://vastraa.in",
    location: "Jaipur, RJ",
    service: "web_development",
    source: "instagram",
    budget: 70000,
    status: "follow_up",
    priority: "high",
    nextFollowUpAt: daysAhead(3),
    createdAt: daysAgo(9),
    activities: [
      activity("lead_9", "Lead created", 9),
      activity("lead_9", "Sent e-commerce proposal", 7),
    ],
  }),
  makeLead({
    businessName: "Crescent Coworks",
    contactPerson: "Imran Qureshi",
    phone: "+91 90040 12345",
    email: "imran@crescentcoworks.com",
    website: "https://crescentcoworks.com",
    location: "Chennai, TN",
    service: "ads_management",
    source: "linkedin",
    budget: 35000,
    status: "contacted",
    priority: "medium",
    nextFollowUpAt: daysAhead(1, 14),
    createdAt: daysAgo(3),
    activities: [
      activity("lead_10", "Lead created", 3),
      activity("lead_10", "LinkedIn DM conversation started", 2),
    ],
  }),
  makeLead({
    businessName: "PetPals Grooming Studio",
    contactPerson: "Divya Menon",
    phone: "+91 93450 66778",
    email: "divya@petpalsstudio.in",
    website: "",
    location: "Kochi, KL",
    service: "social_media_management",
    source: "referral",
    budget: 20000,
    status: "negotiation",
    priority: "medium",
    nextFollowUpAt: daysAhead(0, 18),
    createdAt: daysAgo(14),
    activities: [
      activity("lead_11", "Lead created", 14),
      activity("lead_11", "Negotiation started — wants 3-month trial", 8),
    ],
  }),
  makeLead({
    businessName: "Skyline Real Estate Consultants",
    contactPerson: "Vikas Choudhary",
    phone: "+91 98290 55441",
    email: "vikas@skylinerealestate.in",
    website: "",
    location: "Ahmedabad, GJ",
    service: "seo",
    source: "cold_email",
    budget: 28000,
    status: "new",
    priority: "low",
    createdAt: daysAgo(0, 9),
    activities: [],
  }),
];

// Won leads become clients — project/payment records kept separately.
export const seedClients = [
  {
    id: "client_1",
    leadId: "lead_5",
    projectName: "Social Media Retainer — 6 months",
    startDate: daysAgo(19),
    deadline: daysAhead(160),
    value: 180000,
    received: 60000,
    paymentStatus: "partial",
    projectStatus: "in_progress",
    expenses: 12000,
  },
  {
    id: "client_2",
    leadId: "lead_6",
    projectName: "Brand Identity Package",
    startDate: daysAgo(37),
    deadline: daysAgo(5),
    value: 60000,
    received: 60000,
    paymentStatus: "paid",
    projectStatus: "completed",
    expenses: 8000,
  },
];

export const seedFollowUps = [
  {
    id: "fu_1",
    leadId: "lead_2",
    at: daysAhead(1, 11),
    method: "call",
    notes: "Second call — share ad package pricing.",
    completed: false,
  },
  {
    id: "fu_2",
    leadId: "lead_3",
    at: daysAhead(0, 16),
    method: "whatsapp",
    notes: "Confirm packaging design quote.",
    completed: false,
  },
  {
    id: "fu_3",
    leadId: "lead_11",
    at: daysAhead(0, 18),
    method: "meeting",
    notes: "Zoom — finalize 3-month trial terms.",
    completed: false,
  },
  {
    id: "fu_4",
    leadId: "lead_9",
    at: daysAhead(3, 12),
    method: "email",
    notes: "Follow up on e-commerce proposal.",
    completed: false,
  },
  {
    id: "fu_5",
    leadId: "lead_10",
    at: daysAhead(1, 14),
    method: "linkedin",
    notes: "Send coworking ads case study.",
    completed: false,
  },
  // Overdue items to exercise the Overdue section
  {
    id: "fu_6",
    leadId: "lead_4",
    at: daysAgo(1, 15),
    method: "call",
    notes: "Discuss revised LMS proposal.",
    completed: false,
  },
  {
    id: "fu_7",
    leadId: "lead_5",
    at: daysAgo(2, 10),
    method: "whatsapp",
    notes: "Share month-1 content calendar.",
    completed: true,
  },
];



