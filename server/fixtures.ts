import type { Workspace, Profile, Lead } from "../shared/domain.js";
import { randomUUID } from "node:crypto";

export const demoProfile: Profile = {
  name: "Hassan",
  company: "Humain",
  website: "https://humain.example",
  role: "Solutions Consultant",
  offering:
    "We help growing companies automate procurement and operations with practical AI workflows, cloud integration, and measurable delivery.",
  industries: [
    "information technology & services",
    "hospital & health care",
    "logistics & supply chain",
  ],
  locations: ["Saudi Arabia", "United Arab Emirates"],
  employeeRanges: ["51,200", "201,500", "501,1000", "1001,5000"],
  titles: ["Procurement Director", "Head of Procurement", "IT Director"],
  seniorities: ["director", "head", "vp"],
  keywords: ["automation", "cloud", "procurement"],
  tone: "Consultative",
  language: "English",
  timezone: "Asia/Riyadh",
  meetingMinutes: 30,
};
const rows: [string, string, string, number, string, string, string[]][] = [
  [
    "Afaq Digital",
    "information technology & services",
    "Riyadh, Saudi Arabia",
    420,
    "Maha Alharbi",
    "Procurement Director",
    ["automation", "cloud", "procurement"],
  ],
  [
    "Namaa Health",
    "hospital & health care",
    "Jeddah, Saudi Arabia",
    2300,
    "Khalid Mansour",
    "Head of Procurement",
    ["automation", "cloud", "procurement"],
  ],
  [
    "Sahab Logistics",
    "logistics & supply chain",
    "Dubai, United Arab Emirates",
    860,
    "Reem Hassan",
    "IT Director",
    ["automation", "cloud"],
  ],
  [
    "Naseej Systems",
    "information technology & services",
    "Dammam, Saudi Arabia",
    180,
    "Faisal Salem",
    "Procurement Director",
    ["cloud", "procurement"],
  ],
  [
    "Madar Retail",
    "retail",
    "Riyadh, Saudi Arabia",
    1200,
    "Noura Ali",
    "Head of Procurement",
    ["automation", "procurement"],
  ],
  [
    "Rimal Energy",
    "oil & energy",
    "Dhahran, Saudi Arabia",
    4100,
    "Omar Zaki",
    "Procurement Director",
    ["cloud", "procurement"],
  ],
  [
    "Wadi Cloud",
    "information technology & services",
    "Abu Dhabi, United Arab Emirates",
    310,
    "Dana Faris",
    "IT Director",
    ["cloud", "automation"],
  ],
  [
    "Manara Care",
    "hospital & health care",
    "Riyadh, Saudi Arabia",
    740,
    "Huda Adel",
    "Procurement Director",
    ["procurement"],
  ],
  [
    "Atlas Freight",
    "logistics & supply chain",
    "Doha, Qatar",
    600,
    "Tariq Noor",
    "Operations Manager",
    ["automation", "cloud"],
  ],
  [
    "Luma Financial",
    "financial services",
    "Manama, Bahrain",
    80,
    "Layla Sami",
    "Finance Director",
    ["cloud"],
  ],
];
export function makeDemoLeads(): Lead[] {
  return rows.map((r, i) => ({
    id: `demo-${i + 1}`,
    company: r[0],
    domain: `${r[0].toLowerCase().replaceAll(" ", "")}.example`,
    industry: r[1],
    location: r[2],
    employees: r[3],
    description: `${r[0]} is a fictional ${r[1]} company used to demonstrate researching buyers and finding opportunities for ${r[6].join(", ")}.`,
    keywords: r[6],
    contacts: [
      {
        id: `person-${i + 1}`,
        name: r[4],
        title: r[5],
        email: `${r[4].split(" ")[0].toLowerCase()}@${r[0].toLowerCase().replaceAll(" ", "")}.example`,
        emailVerified: false,
      },
    ],
    stage: i === 2 ? "saved" : "new",
    source: "demo",
    discoveredAt: new Date().toISOString(),
  }));
}
export function emptyWorkspace(userId: string): Workspace {
  return {
    userId,
    version: 0,
    profile: null,
    leads: [],
    drafts: [],
    meetings: [],
    activity: [],
  };
}
export function demoWorkspace(userId: string): Workspace {
  const leads = makeDemoLeads();
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  tomorrow.setUTCHours(7, 0, 0, 0);
  const start = tomorrow.toISOString();
  const end = new Date(tomorrow.getTime() + 1800000).toISOString();
  return {
    ...emptyWorkspace(userId),
    profile: structuredClone(demoProfile),
    leads,
    drafts: [
      {
        id: "draft-demo-1",
        leadId: leads[0].id,
        company: leads[0].company,
        to: leads[0].contacts[0].email!,
        subject:
          "A practical approach to procurement automation at Afaq Digital",
        body: `Hi Maha,\n\nI’m ${demoProfile.name} from ${demoProfile.company}. We help operations teams connect procurement workflows with their existing cloud systems.\n\nI’d like to understand how your team handles supplier onboarding and whether there is a process you would like to simplify.\n\nWould a 30-minute discovery conversation next week be useful?\n\nBest,\n${demoProfile.name}\n${demoProfile.company}`,
        status: "draft",
        provider: "demo",
        createdAt: new Date().toISOString(),
      },
      {
        id: "draft-demo-sent",
        leadId: leads[3].id,
        company: leads[3].company,
        to: leads[3].contacts[0].email!,
        subject: "Exploring cloud workflows at Naseej Systems",
        body: `Hi Faisal,\n\nWould you be open to a conversation about your cloud integration priorities?\n\n${demoProfile.name}\n${demoProfile.company}`,
        status: "sent",
        provider: "demo",
        createdAt: new Date(Date.now() - 86400000).toISOString(),
        sentAt: new Date(Date.now() - 3600000).toISOString(),
      },
    ],
    meetings: [
      {
        id: "meeting-demo-1",
        company: "Naseej Systems",
        title: "Discovery: procurement workflows",
        start,
        end,
        attendee: leads[3].contacts[0].email!,
        source: "demo",
        leadId: leads[3].id,
      },
    ],
    activity: [
      {
        id: randomUUID(),
        text: "Your sample pipeline is ready to explore.",
        kind: "search",
        at: new Date().toISOString(),
      },
    ],
  };
}
