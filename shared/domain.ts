import { z } from "zod";

const text = z.string().trim().min(1).max(300);
const list = z.array(text).min(1).max(12);
export const employeeRanges = [
  "1,50",
  "51,200",
  "201,500",
  "501,1000",
  "1001,5000",
  "5001,1000000",
];
export const industries = [
  "information technology & services",
  "hospital & health care",
  "logistics & supply chain",
  "oil & energy",
  "retail",
  "financial services",
  "construction",
  "telecommunications",
];
export const profileSchema = z.object({
  name: text,
  company: text,
  website: z
    .string()
    .trim()
    .url()
    .max(300)
    .refine(
      (value) => ["http:", "https:"].includes(new URL(value).protocol),
      "Use an http or https company website.",
    ),
  role: text,
  offering: z
    .string()
    .trim()
    .min(20, "Describe your offer in at least 20 characters.")
    .max(3000),
  industries: list,
  locations: list,
  employeeRanges: list.refine(
    (v) => v.every((r) => /^\d+,\d+$/.test(r)),
    "Choose a valid employee range.",
  ),
  titles: list,
  seniorities: z
    .array(
      z.enum([
        "owner",
        "founder",
        "c_suite",
        "partner",
        "vp",
        "head",
        "director",
        "manager",
        "senior",
        "entry",
        "intern",
      ]),
    )
    .min(1)
    .max(11),
  keywords: z.array(text).max(15),
  tone: z.enum(["Consultative", "Direct", "Warm"]),
  language: z.enum(["English", "Arabic"]),
  timezone: text.refine((v) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: v });
      return true;
    } catch {
      return false;
    }
  }, "Use a valid IANA timezone."),
  meetingMinutes: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(45),
    z.literal(60),
  ]),
});
export type Profile = z.infer<typeof profileSchema>;
export type Contact = {
  id: string;
  name: string;
  title: string;
  email?: string;
  emailVerified?: boolean;
  linkedin?: string;
};
export type Source = { title: string; url: string };
export type Report = {
  summary: string;
  fit: string[];
  opportunities: {
    title: string;
    detail: string;
    status: "Verified" | "Needs verification" | "Illustrative";
    sourceUrl: string | null;
  }[];
  strategy: { stage: string; action: string }[];
  caveats: string[];
  sources: Source[];
  generatedAt: string;
  provider: "openai" | "demo";
  fingerprint: string;
};
export type Lead = {
  id: string;
  company: string;
  domain: string;
  industry: string;
  location: string;
  employees: number | null;
  description: string;
  keywords: string[];
  contacts: Contact[];
  stage: "new" | "saved" | "contacted" | "meeting";
  source: "demo" | "apollo";
  discoveredAt: string;
  report?: Report;
};
export type ScorePart = {
  label: string;
  points: number;
  max: number;
  reason: string;
};
export type RankedLead = Lead & { score: number; breakdown: ScorePart[] };
export type Draft = {
  id: string;
  leadId: string;
  company: string;
  to: string;
  subject: string;
  body: string;
  status: "draft" | "sending" | "sent" | "uncertain";
  createdAt: string;
  sentAt?: string;
  gmailId?: string;
  gmailDraftId?: string;
  provider: "demo" | "openai";
};
export type Meeting = {
  id: string;
  requestId?: string;
  status?: "booking" | "confirmed" | "uncertain";
  leadId?: string;
  company: string;
  title: string;
  start: string;
  end: string;
  attendee: string;
  link?: string;
  source: "demo" | "google";
};
export type Activity = {
  id: string;
  text: string;
  at: string;
  kind: "search" | "report" | "email" | "meeting" | "profile";
};
export type Workspace = {
  userId: string;
  version: number;
  profile: Profile | null;
  leads: Lead[];
  drafts: Draft[];
  meetings: Meeting[];
  activity: Activity[];
  googleTokens?: string;
};
export type AppConfig = {
  mode: "demo" | "live";
  authConfigured: boolean;
  integrations: {
    apollo: boolean;
    openai: boolean;
    google: boolean;
    database: boolean;
  };
};
export type WorkspaceView = Omit<Workspace, "googleTokens" | "leads"> & {
  leads: RankedLead[];
  googleConnected: boolean;
};

const normalize = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s&]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
const match = (value: string, preferences: string[]) =>
  preferences.some((p) => normalize(value).includes(normalize(p)));

/** Fit score, not a conversion probability. Missing evidence earns zero points. */
export function rankLead(lead: Lead, profile: Profile): RankedLead {
  const sector = match(lead.industry, profile.industries);
  const location = match(lead.location, profile.locations);
  const size =
    lead.employees !== null &&
    profile.employeeRanges.some((r) => {
      const [min, max] = r.split(",").map(Number);
      return lead.employees! >= min && lead.employees! <= max;
    });
  const contact = lead.contacts.some((c) => match(c.title, profile.titles));
  const words = normalize(
    `${lead.description} ${lead.keywords.join(" ")} ${lead.industry}`,
  );
  const hits = profile.keywords.filter((k) =>
    words.includes(normalize(k)),
  ).length;
  const relevance = profile.keywords.length
    ? Math.round((20 * hits) / profile.keywords.length)
    : 0;
  const breakdown: ScorePart[] = [
    {
      label: "Industry",
      points: sector ? 25 : 0,
      max: 25,
      reason: sector
        ? "Matches a target industry"
        : "Industry not matched or unavailable",
    },
    {
      label: "Location",
      points: location ? 20 : 0,
      max: 20,
      reason: location
        ? "Headquarters matches your target market"
        : "Headquarters outside target or unavailable",
    },
    {
      label: "Company size",
      points: size ? 15 : 0,
      max: 15,
      reason:
        lead.employees === null
          ? "Headcount unavailable; no points assumed"
          : size
            ? "Within your preferred employee range"
            : "Outside preferred employee range",
    },
    {
      label: "Buyer role",
      points: contact ? 20 : 0,
      max: 20,
      reason: contact
        ? "Target buyer role identified"
        : "Target buyer role not yet identified",
    },
    {
      label: "Keywords",
      points: relevance,
      max: 20,
      reason: profile.keywords.length
        ? `${hits} of ${profile.keywords.length} keywords matched`
        : "Add keywords to assess relevance",
    },
  ];
  return {
    ...lead,
    score: breakdown.reduce((s, p) => s + p.points, 0),
    breakdown,
  };
}
export function rankedLeads(
  leads: Lead[],
  profile: Profile | null,
): RankedLead[] {
  if (!profile) return [];
  return leads
    .map((l) => rankLead(l, profile))
    .sort((a, b) => b.score - a.score || a.company.localeCompare(b.company));
}
export const draftEditSchema = z.object({
  to: z.string().trim().email().max(254),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((v) => !/[\r\n]/.test(v), "Subject must be a single line."),
  body: z.string().trim().min(10).max(12000),
});
export const meetingSchema = z.object({
  requestId: z.string().uuid(),
  leadId: text,
  title: z.string().trim().min(3).max(200),
  attendee: z.string().trim().email(),
  start: z.string().datetime({ offset: true }),
  minutes: z.union([
    z.literal(15),
    z.literal(30),
    z.literal(45),
    z.literal(60),
  ]),
  approved: z.literal(true),
});
