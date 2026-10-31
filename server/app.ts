import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { clerkMiddleware, getAuth } from "@clerk/express";
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { config } from "./config.js";
import { HttpError } from "./errors.js";
import { readWorkspace, mutateWorkspace, resetDemo } from "./store.js";
import { makeDemoLeads } from "./fixtures.js";
import { searchApollo, enrichContact } from "./apollo.js";
import { researchLead, draftOutreach, reportFingerprint } from "./agent.js";
import {
  oauthClient,
  googleScopes,
  encryptTokens,
  authorizedGoogle,
  listGoogleWorkspace,
  saveGmailDraft,
  sendGmail,
  bookGoogleMeeting,
  decryptTokens,
} from "./google.js";
import {
  profileSchema,
  rankedLeads,
  draftEditSchema,
  meetingSchema,
} from "../shared/domain.js";
import type {
  Workspace,
  Lead,
  Draft,
  AppConfig,
  Activity,
  Meeting,
} from "../shared/domain.js";

const cookieOptions = {
  httpOnly: true,
  secure: config.production,
  sameSite: "lax" as const,
  signed: true,
  path: "/",
};
function activity(w: Workspace, text: string, kind: Activity["kind"]) {
  w.activity.unshift({
    id: randomUUID(),
    text,
    kind,
    at: new Date().toISOString(),
  });
}
function leadById(w: Workspace, id: string): Lead {
  const lead = w.leads.find((l) => l.id === id);
  if (!lead) throw new HttpError(404, "This lead is not in your workspace.");
  return lead;
}
function draftById(w: Workspace, id: string): Draft {
  const draft = w.drafts.find((d) => d.id === id);
  if (!draft) throw new HttpError(404, "This draft is not in your workspace.");
  return draft;
}
function requireProfile(w: Workspace) {
  if (!w.profile)
    throw new HttpError(
      409,
      "Build your company profile before finding leads.",
    );
  return w.profile;
}
function publicView(w: Workspace) {
  const { googleTokens, ...rest } = w;
  return {
    ...rest,
    leads: rankedLeads(w.leads, w.profile),
    googleConnected: !!googleTokens,
  };
}
const searches = new Map<
  string,
  { at: number; result: Awaited<ReturnType<typeof searchApollo>> }
>();
const searchesInFlight = new Map<
  string,
  Promise<Awaited<ReturnType<typeof searchApollo>>>
>();

export function createApp() {
  const app = express();
  const clerkHost = Buffer.from(
    config.clerkPublishable?.split("_")[2] || "",
    "base64",
  )
    .toString("utf8")
    .replace(/\$$/, "");
  const clerkOrigin = /^[a-z0-9.-]+$/i.test(clerkHost)
    ? [`https://${clerkHost}`]
    : [];
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY_HOPS)
    app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
  app.use(
    helmet({
      contentSecurityPolicy: config.production
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: [
                "'self'",
                ...clerkOrigin,
                "https://*.clerk.accounts.dev",
                "https://*.clerk.com",
                "https://challenges.cloudflare.com",
              ],
              connectSrc: [
                "'self'",
                ...clerkOrigin,
                "https://*.clerk.accounts.dev",
                "https://*.clerk.com",
                "https://clerk-telemetry.com",
              ],
              imgSrc: ["'self'", "data:", "https://img.clerk.com"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              frameSrc: [
                ...clerkOrigin,
                "https://*.clerk.accounts.dev",
                "https://*.clerk.com",
                "https://challenges.cloudflare.com",
              ],
              workerSrc: ["'self'", "blob:"],
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cors({ origin: config.origin, credentials: true }));
  app.use(express.json({ limit: "64kb" }));
  app.use(cookieParser(config.cookieSecret));
  app.get("/api/health", (_req, res) =>
    res.json({ ok: true, mode: config.demo ? "demo" : "live" }),
  );
  app.get("/api/config", (_req, res) =>
    res.json({
      mode: config.demo ? "demo" : "live",
      authConfigured: !!(config.clerkSecret && config.clerkPublishable),
      integrations: {
        apollo: !!config.apolloKey,
        openai: !!config.openaiKey,
        google: !!(config.googleClientId && config.googleClientSecret),
        database: !config.demo && !!config.mongodb,
      },
    } satisfies AppConfig),
  );

  app.get("/api/google/callback", async (req, res) => {
    const raw = req.signedCookies.google_state;
    res.clearCookie("google_state", { path: "/" });
    try {
      if (
        !raw ||
        typeof raw !== "string" ||
        typeof req.query.state !== "string"
      )
        throw new HttpError(400, "Invalid OAuth state.");
      const state = z
        .object({ nonce: z.string(), userId: z.string(), expires: z.number() })
        .parse(JSON.parse(raw));
      const expected = Buffer.from(state.nonce),
        received = Buffer.from(req.query.state);
      if (
        expected.length !== received.length ||
        !timingSafeEqual(expected, received) ||
        Date.now() > state.expires ||
        config.demo
      )
        throw new HttpError(400, "OAuth state expired or invalid.");
      if (req.query.error || typeof req.query.code !== "string")
        return res.redirect(`${config.origin}/app/connections?oauth=cancelled`);
      const client = oauthClient(),
        { tokens } = await client.getToken(req.query.code);
      if (
        !googleScopes.every((scope) => tokens.scope?.split(" ").includes(scope))
      )
        throw new HttpError(
          400,
          "Required Google permissions were not granted.",
        );
      await mutateWorkspace(state.userId, (w) => {
        const prior = w.googleTokens ? decryptTokens(w.googleTokens) : {};
        w.googleTokens = encryptTokens({ ...prior, ...tokens });
      });
      res.redirect(`${config.origin}/app/connections?oauth=connected`);
    } catch {
      res.redirect(`${config.origin}/app/connections?oauth=failed`);
    }
  });

  if (!config.demo)
    app.use(
      clerkMiddleware({
        secretKey: config.clerkSecret,
        publishableKey: config.clerkPublishable,
        authorizedParties: [config.origin],
      }),
    );
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      req.get("origin") !== config.origin
    )
      return next(
        new HttpError(
          403,
          "This request must come from the Jordy application.",
        ),
      );
    if (config.demo) {
      let id = req.signedCookies.jordy_demo;
      if (typeof id !== "string" || !/^demo-[a-f\d-]{36}$/.test(id)) {
        id = `demo-${randomUUID()}`;
        res.cookie("jordy_demo", id, { ...cookieOptions, maxAge: 86400000 });
      }
      res.locals.userId = id;
    } else {
      const auth = getAuth(req);
      if (!auth.userId)
        return next(new HttpError(401, "Sign in to access your workspace."));
      res.locals.userId = auth.userId;
    }
    next();
  });
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 180,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      keyGenerator: (req, res) =>
        res.locals.userId || ipKeyGenerator(req.ip || "127.0.0.1"),
      message: { error: "Too many requests. Try again in a minute." },
    }),
  );
  const expensive = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (_req, res) => res.locals.userId,
    message: {
      error: "Research and search limit reached. Try again in a minute.",
    },
  });
  app.get("/api/workspace", async (_req, res) =>
    res.json(publicView(await readWorkspace(res.locals.userId))),
  );
  app.post("/api/demo/reset", async (_req, res) => {
    if (!config.demo)
      throw new HttpError(404, "Demo reset is unavailable in live mode.");
    await resetDemo(res.locals.userId);
    res.json({ ok: true });
  });
  app.put("/api/profile", async (req, res) => {
    const profile = profileSchema.parse(req.body);
    await mutateWorkspace(res.locals.userId, (w) => {
      w.profile = profile;
      activity(
        w,
        "Your company profile and ideal customer preferences were updated.",
        "profile",
      );
    });
    res.json({ profile });
  });
  app.post("/api/leads/search", expensive, async (req, res) => {
    const input = z
      .object({
        page: z.number().int().min(1).max(500).default(1),
        locations: z
          .array(z.string().trim().min(1).max(150))
          .min(1)
          .max(12)
          .optional(),
        industries: z
          .array(z.string().trim().min(1).max(150))
          .min(1)
          .max(12)
          .optional(),
        titles: z
          .array(z.string().trim().min(1).max(150))
          .min(1)
          .max(12)
          .optional(),
        employeeRanges: z
          .array(z.string().regex(/^\d+,\d+$/))
          .min(1)
          .max(12)
          .optional(),
      })
      .parse(req.body);
    const userId = res.locals.userId as string,
      w = await readWorkspace(userId),
      savedProfile = requireProfile(w);
    const { page, ...overrides } = input,
      profile = profileSchema.parse({ ...savedProfile, ...overrides });
    let result: { leads: Lead[]; total: number };
    const key = JSON.stringify({ userId, profile, page }),
      cached = searches.get(key);
    if (cached && Date.now() - cached.at < 600000) result = cached.result;
    else if (config.demo)
      result = {
        leads:
          page === 1
            ? makeDemoLeads().filter(
                (l) =>
                  profile.industries.includes(l.industry) &&
                  profile.locations.some((v) =>
                    l.location.toLowerCase().includes(v.toLowerCase()),
                  ) &&
                  l.employees !== null &&
                  profile.employeeRanges.some((r) => {
                    const [a, b] = r.split(",").map(Number);
                    return l.employees! >= a && l.employees! <= b;
                  }),
              )
            : [],
        total: makeDemoLeads().length,
      };
    else {
      let work = searchesInFlight.get(key);
      if (!work) {
        work = searchApollo(profile, page);
        searchesInFlight.set(key, work);
      }
      try {
        result = await work;
        if (searches.size >= 500)
          searches.delete(searches.keys().next().value!);
        searches.set(key, { at: Date.now(), result });
      } finally {
        if (searchesInFlight.get(key) === work) searchesInFlight.delete(key);
      }
    }
    await mutateWorkspace(userId, (current) => {
      for (const incoming of result.leads) {
        const old = current.leads.find(
          (l) =>
            l.id === incoming.id ||
            (!!l.domain && l.domain === incoming.domain),
        );
        if (old) {
          old.contacts = [
            ...old.contacts,
            ...incoming.contacts.filter(
              (c) => !old.contacts.some((o) => o.id === c.id),
            ),
          ];
        } else if (current.leads.length < 500) current.leads.push(incoming);
      }
      activity(
        current,
        `Found ${result.leads.length} matching companies${config.demo ? " in the demo dataset" : " through Apollo"}.`,
        "search",
      );
    });
    res.json({
      found: result.leads.length,
      total: result.total,
      page,
      cached: !!cached,
      ids: result.leads.map((l) => l.id),
    });
  });
  app.patch("/api/leads/:id", async (req, res) => {
    const { stage } = z
      .object({ stage: z.enum(["new", "saved", "contacted", "meeting"]) })
      .parse(req.body);
    await mutateWorkspace(res.locals.userId, (w) => {
      leadById(w, String(req.params.id)).stage = stage;
    });
    res.json({ ok: true });
  });
  app.post("/api/leads/:id/research", expensive, async (req, res) => {
    const userId = res.locals.userId as string,
      w = await readWorkspace(userId),
      lead = leadById(w, String(req.params.id)),
      profile = requireProfile(w);
    const report = await researchLead(lead, profile, userId);
    await mutateWorkspace(userId, (current) => {
      const target = leadById(current, lead.id);
      if (
        report.fingerprint !==
        reportFingerprint(target, requireProfile(current))
      )
        throw new HttpError(
          409,
          "Your profile or lead changed during research. Generate a fresh brief.",
        );
      target.report = report;
      activity(
        current,
        `Research brief prepared for ${lead.company}.`,
        "report",
      );
    });
    res.json({ report });
  });
  app.post("/api/leads/:id/enrich", expensive, async (req, res) => {
    const { approved } = z
      .object({ approved: z.literal(true) })
      .parse(req.body);
    void approved;
    const w = await readWorkspace(res.locals.userId),
      lead = leadById(w, String(req.params.id)),
      contact = lead.contacts[0];
    if (!contact)
      throw new HttpError(404, "No contact is available to enrich.");
    const enriched = config.demo ? contact : await enrichContact(contact);
    await mutateWorkspace(res.locals.userId, (current) => {
      const target = leadById(current, lead.id);
      target.contacts = target.contacts.map((c) =>
        c.id === enriched.id ? enriched : c,
      );
    });
    res.json({ contact: enriched });
  });
  app.post("/api/leads/:id/draft", expensive, async (req, res) => {
    const w = await readWorkspace(res.locals.userId),
      lead = leadById(w, String(req.params.id)),
      draft = await draftOutreach(lead, requireProfile(w));
    await mutateWorkspace(res.locals.userId, (current) => {
      if (current.drafts.length >= 500)
        throw new HttpError(
          409,
          "Your workspace has reached its 500-message limit.",
        );
      current.drafts.unshift(draft);
      activity(
        current,
        `Outreach drafted for ${lead.company}. Awaiting your review.`,
        "email",
      );
    });
    res.status(201).json({ draft });
  });
  app.put("/api/drafts/:id", async (req, res) => {
    const edit = draftEditSchema.parse(req.body);
    await mutateWorkspace(res.locals.userId, (w) => {
      const draft = draftById(w, String(req.params.id));
      if (draft.status !== "draft")
        throw new HttpError(409, "Only unsent drafts can be edited.");
      Object.assign(draft, edit);
    });
    res.json({ ok: true });
  });
  app.post("/api/drafts/:id/gmail", async (req, res) => {
    const w = await readWorkspace(res.locals.userId),
      draft = draftById(w, String(req.params.id));
    if (draft.status !== "draft")
      throw new HttpError(409, "Only unsent drafts can be synced.");
    draftEditSchema.parse(draft);
    const gmailDraftId = config.demo
      ? `demo-gmail-${draft.id}`
      : await saveGmailDraft(res.locals.userId, draft);
    await mutateWorkspace(res.locals.userId, (current) => {
      draftById(current, draft.id).gmailDraftId = gmailDraftId;
    });
    res.json({ ok: true });
  });
  app.post("/api/drafts/:id/send", async (req, res) => {
    const approval = z
      .object({ approved: z.literal(true), content: draftEditSchema })
      .parse(req.body);
    const userId = res.locals.userId as string,
      id = String(req.params.id);
    if (!config.demo) await authorizedGoogle(userId);
    const draft = await mutateWorkspace(userId, (current) => {
      const d = draftById(current, id);
      if (d.status === "sent") return null;
      if (d.status !== "draft")
        throw new HttpError(
          409,
          "This message is sending or its delivery is uncertain. Check Gmail before taking further action.",
        );
      const content = draftEditSchema.parse(d);
      if (JSON.stringify(content) !== JSON.stringify(approval.content))
        throw new HttpError(
          409,
          "This draft changed after your review. Reload and approve its latest contents.",
        );
      d.status = "sending";
      return { ...d };
    });
    if (!draft) return res.json({ ok: true, alreadySent: true });
    try {
      const gmailId = config.demo
        ? `demo-${randomUUID()}`
        : await sendGmail(userId, draft);
      await mutateWorkspace(userId, (current) => {
        const d = draftById(current, id);
        d.status = "sent";
        d.sentAt = new Date().toISOString();
        d.gmailId = gmailId;
        leadById(current, d.leadId).stage = "contacted";
        activity(
          current,
          `${config.demo ? "Simulated email" : "Email"} sent to ${d.company}.`,
          "email",
        );
      });
      res.json({ ok: true });
    } catch (err) {
      await mutateWorkspace(userId, (current) => {
        draftById(current, id).status = "uncertain";
      });
      if (err instanceof HttpError) throw err;
      throw new HttpError(
        502,
        "Delivery could not be confirmed. Check Gmail Sent before attempting any new outreach. Automatic retries are disabled.",
      );
    }
  });
  app.get("/api/google/workspace", async (_req, res) => {
    if (config.demo) return res.json({ sent: [], events: [] });
    res.json(await listGoogleWorkspace(res.locals.userId));
  });
  app.post("/api/google/connect", async (_req, res) => {
    if (config.demo)
      throw new HttpError(
        409,
        "Google connections are disabled in demo mode. Configure live mode to connect your account.",
      );
    const nonce = randomBytes(32).toString("hex");
    res.cookie(
      "google_state",
      JSON.stringify({
        nonce,
        userId: res.locals.userId,
        expires: Date.now() + 600000,
      }),
      { ...cookieOptions, maxAge: 600000 },
    );
    res.json({
      url: oauthClient().generateAuthUrl({
        access_type: "offline",
        prompt: "consent",
        include_granted_scopes: true,
        scope: googleScopes,
        state: nonce,
      }),
    });
  });
  app.delete("/api/google/connect", async (_req, res) => {
    if (!config.demo) {
      const auth = await authorizedGoogle(res.locals.userId);
      try {
        await auth.revokeCredentials();
      } catch {
        throw new HttpError(
          502,
          "Google could not revoke access. Try again, or revoke Jordy in your Google account settings.",
        );
      }
    }
    await mutateWorkspace(res.locals.userId, (w) => {
      w.googleTokens = undefined;
    });
    res.json({ ok: true });
  });
  app.post("/api/meetings", async (req, res) => {
    const input = meetingSchema.parse(req.body),
      userId = res.locals.userId as string,
      w = await readWorkspace(userId),
      lead = leadById(w, input.leadId),
      profile = requireProfile(w);
    const start = new Date(input.start),
      end = new Date(start.getTime() + input.minutes * 60000);
    if (start.getTime() < Date.now() + 60000)
      throw new HttpError(
        400,
        "Choose a meeting at least one minute in the future.",
      );
    if (!config.demo) await authorizedGoogle(userId);
    const meeting: Meeting = {
      id: input.requestId,
      requestId: input.requestId,
      status: "booking",
      leadId: lead.id,
      company: lead.company,
      title: input.title,
      start: start.toISOString(),
      end: end.toISOString(),
      attendee: input.attendee,
      source: config.demo ? "demo" : "google",
    };
    const existing = await mutateWorkspace(userId, (current) => {
      const previous = current.meetings.find(
        (m) => m.requestId === input.requestId,
      );
      if (previous) {
        if (previous.status === "confirmed") return previous;
        throw new HttpError(
          409,
          "This booking is pending or uncertain. Check Google Calendar before booking again.",
        );
      }
      if (
        current.meetings.some(
          (m) =>
            Date.parse(m.start) < end.getTime() &&
            Date.parse(m.end) > start.getTime(),
        )
      )
        throw new HttpError(
          409,
          "That time overlaps a meeting in your workspace. Choose another time.",
        );
      current.meetings.push(meeting);
      return null;
    });
    if (existing) return res.json({ meeting: existing });
    try {
      const booked = config.demo
        ? meeting
        : await bookGoogleMeeting(userId, meeting, profile.timezone);
      await mutateWorkspace(userId, (current) => {
        const index = current.meetings.findIndex(
          (m) => m.requestId === input.requestId,
        );
        current.meetings[index] = { ...booked, status: "confirmed" };
        leadById(current, lead.id).stage = "meeting";
        activity(
          current,
          `${config.demo ? "Demo meeting" : "Meeting"} scheduled with ${lead.company}.`,
          "meeting",
        );
      });
      res.status(201).json({ meeting: { ...booked, status: "confirmed" } });
    } catch (err) {
      await mutateWorkspace(userId, (current) => {
        const index = current.meetings.findIndex(
          (m) => m.requestId === input.requestId,
        );
        if (err instanceof HttpError && err.status === 409)
          current.meetings.splice(index, 1);
        else current.meetings[index].status = "uncertain";
      });
      if (err instanceof HttpError) throw err;
      throw new HttpError(
        502,
        "The booking could not be confirmed. Check Google Calendar before booking again.",
      );
    }
  });
  app.use("/api", (_req, _res, next) =>
    next(new HttpError(404, "This API endpoint does not exist.")),
  );
  if (config.production) {
    app.use(express.static(path.resolve("dist"), { index: false }));
    app.get("/{*path}", (_req, res) =>
      res.sendFile(path.resolve("dist/index.html")),
    );
  }
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (err instanceof z.ZodError)
        return res.status(400).json({
          error: err.issues
            .map((i) => `${i.path.join(".") || "Input"}: ${i.message}`)
            .join("; "),
        });
      if (err instanceof HttpError)
        return res.status(err.status).json({ error: err.message });
      if (err instanceof SyntaxError && "body" in err)
        return res
          .status(400)
          .json({ error: "The request contains invalid JSON." });
      console.error(
        "Request failed:",
        err instanceof Error ? err.name : "Unknown error",
      );
      res.status(500).json({
        error:
          "The request could not be completed. Check the service configuration and try again.",
      });
    },
  );
  return app;
}
