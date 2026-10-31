import { z } from "zod";
import {
  demoWorkspace,
  makeDemoLeads,
  makeDemoReport,
  makeDemoDraft,
} from "../../shared/demo.js";
import {
  profileSchema,
  draftEditSchema,
  meetingSchema,
  rankedLeads,
} from "../../shared/domain.js";
import type {
  AppConfig,
  Workspace,
  Lead,
  Draft,
  Meeting,
  Activity,
} from "../../shared/domain.js";

export const browserDemoEnabled = import.meta.env.VITE_PUBLIC_DEMO === "true";
export const browserDemoConfig: AppConfig = {
  mode: "demo",
  authConfigured: false,
  integrations: {
    apollo: false,
    openai: false,
    google: false,
    database: false,
  },
};
type DemoStorage = Pick<Storage, "getItem" | "setItem">;
const storageKey = "jordy-public-demo-v1";
const searchSchema = profileSchema
  .pick({
    locations: true,
    industries: true,
    titles: true,
    employeeRanges: true,
  })
  .partial()
  .extend({ page: z.number().int().min(1).max(500).default(1) });

/** Explicit static-demo adapter. This never runs as a fallback for a live API. */
export function createBrowserDemoClient(storage?: DemoStorage) {
  let current: Workspace | undefined;
  function load(): Workspace {
    if (current) return structuredClone(current);
    try {
      const serialized = storage?.getItem(storageKey);
      if (serialized) {
        const parsed = JSON.parse(serialized) as Workspace;
        if (
          parsed.userId === "browser-demo" &&
          profileSchema.safeParse(parsed.profile).success &&
          [parsed.leads, parsed.drafts, parsed.meetings, parsed.activity].every(
            Array.isArray,
          )
        )
          current = parsed;
      }
    } catch {
      /* A blocked or obsolete storage entry starts a fresh sample. */
    }
    current ??= demoWorkspace("browser-demo");
    return structuredClone(current);
  }
  function persist(workspace: Workspace) {
    workspace.version += 1;
    workspace.activity = workspace.activity.slice(0, 100);
    if (workspace.drafts.length > 200 || workspace.meetings.length > 200)
      throw new Error(
        "This demo is full. Reset the demo workspace to start again.",
      );
    try {
      storage?.setItem(storageKey, JSON.stringify(workspace));
    } catch {
      throw new Error(
        "Demo storage is full or unavailable. Reset the demo or use a browser that allows session storage.",
      );
    }
    current = structuredClone(workspace);
  }
  function activity(
    workspace: Workspace,
    text: string,
    kind: Activity["kind"],
  ) {
    workspace.activity.unshift({
      id: crypto.randomUUID(),
      text,
      kind,
      at: new Date().toISOString(),
    });
  }
  function lead(workspace: Workspace, id: string): Lead {
    const value = workspace.leads.find((l) => l.id === id);
    if (!value) throw new Error("This lead is not in your demo workspace.");
    return value;
  }
  function draft(workspace: Workspace, id: string): Draft {
    const value = workspace.drafts.find((d) => d.id === id);
    if (!value) throw new Error("This draft is not in your demo workspace.");
    return value;
  }
  return async function request<T>(
    path: string,
    options: { method?: string; body?: unknown } = {},
  ): Promise<T> {
    const method = options.method || "GET",
      workspace = load();
    const profile = () => {
      if (!workspace.profile) throw new Error("Build your profile first.");
      return workspace.profile;
    };
    const respond = (value: unknown) => value as T;
    if (method === "GET" && path === "/config")
      return respond(browserDemoConfig);
    if (method === "GET" && path === "/workspace")
      return respond({
        ...workspace,
        leads: rankedLeads(workspace.leads, workspace.profile),
        googleConnected: false,
      });
    if (method === "POST" && path === "/demo/reset") {
      persist(demoWorkspace("browser-demo"));
      return respond({ ok: true });
    }
    if (method === "PUT" && path === "/profile") {
      workspace.profile = profileSchema.parse(options.body);
      activity(workspace, "Your demo profile was updated.", "profile");
      persist(workspace);
      return respond({ profile: workspace.profile });
    }
    if (method === "POST" && path === "/leads/search") {
      const { page, ...filters } = searchSchema.parse(options.body || {}),
        target = { ...profile(), ...filters };
      const matches = makeDemoLeads().filter(
        (l) =>
          target.industries.includes(l.industry) &&
          target.locations.some((v) =>
            l.location.toLowerCase().includes(v.toLowerCase()),
          ) &&
          l.employees !== null &&
          target.employeeRanges.some((r) => {
            const [a, b] = r.split(",").map(Number);
            return l.employees! >= a && l.employees! <= b;
          }) &&
          l.contacts.some((c) =>
            target.titles.some((t) =>
              c.title.toLowerCase().includes(t.toLowerCase()),
            ),
          ),
      );
      const results = matches.slice((page - 1) * 50, page * 50);
      activity(
        workspace,
        `Found ${results.length} matching companies in the demo dataset.`,
        "search",
      );
      persist(workspace);
      return respond({
        found: results.length,
        total: matches.length,
        ids: results.map((l) => l.id),
        page,
        cached: false,
      });
    }
    const leadRoute = /^\/leads\/([^/]+)(?:\/(research|draft|enrich))?$/.exec(
      path,
    );
    if (leadRoute) {
      const target = lead(workspace, decodeURIComponent(leadRoute[1])),
        action = leadRoute[2];
      if (method === "PATCH" && !action) {
        target.stage = z
          .object({ stage: z.enum(["new", "saved", "contacted", "meeting"]) })
          .parse(options.body).stage;
        persist(workspace);
        return respond({ ok: true });
      }
      if (method === "POST" && action === "research") {
        target.report = makeDemoReport(
          target,
          profile(),
          JSON.stringify({ profile: profile(), id: target.id }),
        );
        activity(
          workspace,
          `Research brief prepared for ${target.company}.`,
          "report",
        );
        persist(workspace);
        return respond({ report: target.report });
      }
      if (method === "POST" && action === "draft") {
        const result = makeDemoDraft(target, profile());
        workspace.drafts.unshift(result);
        activity(
          workspace,
          `Outreach drafted for ${target.company}. Awaiting your review.`,
          "email",
        );
        persist(workspace);
        return respond({ draft: result });
      }
      if (method === "POST" && action === "enrich") {
        z.object({ approved: z.literal(true) }).parse(options.body);
        return respond({ contact: target.contacts[0] });
      }
    }
    const draftRoute = /^\/drafts\/([^/]+)(?:\/(send|gmail))?$/.exec(path);
    if (draftRoute) {
      const target = draft(workspace, decodeURIComponent(draftRoute[1])),
        action = draftRoute[2];
      if (method === "PUT" && !action) {
        if (target.status !== "draft")
          throw new Error("Only unsent drafts can be edited.");
        Object.assign(target, draftEditSchema.parse(options.body));
        persist(workspace);
        return respond({ ok: true });
      }
      if (method === "POST" && action === "gmail") {
        if (target.status !== "draft")
          throw new Error("Only unsent drafts can be synced.");
        draftEditSchema.parse(target);
        target.gmailDraftId = `demo-${target.id}`;
        persist(workspace);
        return respond({ ok: true });
      }
      if (method === "POST" && action === "send") {
        const approved = z
          .object({ approved: z.literal(true), content: draftEditSchema })
          .parse(options.body);
        if (target.status === "sent")
          return respond({ ok: true, alreadySent: true });
        if (target.status !== "draft")
          throw new Error("This draft cannot be sent.");
        if (
          JSON.stringify(draftEditSchema.parse(target)) !==
          JSON.stringify(approved.content)
        )
          throw new Error(
            "This draft changed after your review. Approve its latest contents.",
          );
        target.status = "sent";
        target.sentAt = new Date().toISOString();
        lead(workspace, target.leadId).stage = "contacted";
        activity(
          workspace,
          `Simulated email sent to ${target.company}.`,
          "email",
        );
        persist(workspace);
        return respond({ ok: true });
      }
    }
    if (method === "POST" && path === "/meetings") {
      const input = meetingSchema.parse(options.body),
        target = lead(workspace, input.leadId);
      const prior = workspace.meetings.find(
        (m) => m.requestId === input.requestId,
      );
      if (prior) return respond({ meeting: prior });
      const start = new Date(input.start),
        end = new Date(start.getTime() + input.minutes * 60000);
      if (start.getTime() < Date.now() + 60000)
        throw new Error("Choose a meeting at least one minute in the future.");
      if (
        workspace.meetings.some(
          (m) =>
            Date.parse(m.start) < end.getTime() &&
            Date.parse(m.end) > start.getTime(),
        )
      )
        throw new Error(
          "That time overlaps an existing demo meeting. Choose another time.",
        );
      const meeting: Meeting = {
        id: input.requestId,
        requestId: input.requestId,
        status: "confirmed",
        leadId: target.id,
        company: target.company,
        title: input.title,
        attendee: input.attendee,
        start: start.toISOString(),
        end: end.toISOString(),
        source: "demo",
      };
      workspace.meetings.push(meeting);
      target.stage = "meeting";
      activity(
        workspace,
        `Demo meeting scheduled with ${target.company}.`,
        "meeting",
      );
      persist(workspace);
      return respond({ meeting });
    }
    if (path.startsWith("/google/"))
      throw new Error(
        "Google connections are disabled in this simulated demo.",
      );
    throw new Error("This action is unavailable in the static demo.");
  };
}

let client: ReturnType<typeof createBrowserDemoClient> | undefined;
export function browserDemoRequest<T>(
  path: string,
  options?: { method?: string; body?: unknown },
): Promise<T> {
  if (!browserDemoEnabled) throw new Error("Browser demo mode is not enabled.");
  if (!client) {
    let storage: Storage | undefined;
    try {
      storage = window.sessionStorage;
    } catch {
      /* Private browser settings can disable storage. */
    }
    client = createBrowserDemoClient(storage);
  }
  return client<T>(path, options);
}
