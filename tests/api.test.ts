import request from "supertest";
import { beforeEach, describe, it, expect } from "vitest";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app.js";
import { demoProfile } from "../server/fixtures.js";
import type { WorkspaceView } from "../shared/domain.js";
const app = createApp(),
  origin = "http://localhost:5173";
let browser: ReturnType<typeof request.agent>;
beforeEach(async () => {
  browser = request.agent(app);
  await browser.get("/api/workspace");
});
describe("complete demo workflow and safety boundaries", () => {
  it("keeps browser workspaces isolated and excludes credentials from responses", async () => {
    await browser
      .put("/api/profile")
      .set("Origin", origin)
      .send({ ...demoProfile, company: "Only this browser" })
      .expect(200);
    const mine = await browser.get("/api/workspace"),
      other = await request.agent(app).get("/api/workspace");
    expect(mine.body.profile.company).toBe("Only this browser");
    expect(other.body.profile.company).toBe(demoProfile.company);
    expect(mine.body).not.toHaveProperty("googleTokens");
  });
  it("blocks cross-origin writes and invalid profiles", async () => {
    await browser
      .put("/api/profile")
      .set("Origin", "https://other.example")
      .send(demoProfile)
      .expect(403);
    await browser
      .put("/api/profile")
      .set("Origin", origin)
      .send({ ...demoProfile, offering: "short" })
      .expect(400);
  });
  it("finds leads, prepares a brief, and saves a personalized draft", async () => {
    const result = await browser
      .post("/api/leads/search")
      .set("Origin", origin)
      .send({ page: 1 })
      .expect(200);
    expect(result.body.found).toBeGreaterThan(0);
    const brief = await browser
      .post("/api/leads/demo-1/research")
      .set("Origin", origin)
      .send({})
      .expect(200);
    expect(brief.body.report.provider).toBe("demo");
    expect(
      brief.body.report.opportunities.every(
        (o: { status: string }) => o.status === "Illustrative",
      ),
    ).toBe(true);
    const draft = await browser
      .post("/api/leads/demo-1/draft")
      .set("Origin", origin)
      .send({})
      .expect(201);
    expect(draft.body.draft.status).toBe("draft");
    expect(draft.body.draft.body).toContain(demoProfile.company);
  });
  it("rejects missing approval and stale reviewed content, and prevents duplicate sends", async () => {
    const w = (await browser.get("/api/workspace")).body as WorkspaceView,
      draft = w.drafts[0],
      content = { to: draft.to, subject: draft.subject, body: draft.body };
    await browser
      .post(`/api/drafts/${draft.id}/send`)
      .set("Origin", origin)
      .send({})
      .expect(400);
    await browser
      .post(`/api/drafts/${draft.id}/send`)
      .set("Origin", origin)
      .send({
        approved: true,
        content: { ...content, subject: "A different draft" },
      })
      .expect(409);
    const results = await Promise.all(
      [1, 2].map(() =>
        browser
          .post(`/api/drafts/${draft.id}/send`)
          .set("Origin", origin)
          .send({ approved: true, content }),
      ),
    );
    expect(results.every((r) => [200, 409].includes(r.status))).toBe(true);
    const after = (await browser.get("/api/workspace")).body as WorkspaceView;
    expect(
      after.drafts.filter((d) => d.id === draft.id && d.status === "sent"),
    ).toHaveLength(1);
    expect(
      after.activity.filter((a) => a.text.includes("Simulated email sent")),
    ).toHaveLength(1);
    await browser
      .put(`/api/drafts/${draft.id}`)
      .set("Origin", origin)
      .send(content)
      .expect(409);
  });
  it("creates approved meetings once and rejects conflicting or past times", async () => {
    const future = new Date(Date.now() + 3 * 86400000);
    future.setUTCHours(9, 0, 0, 0);
    const body = {
      requestId: randomUUID(),
      leadId: "demo-1",
      title: "Discovery with Afaq",
      attendee: "maha@afaqdigital.example",
      start: future.toISOString(),
      minutes: 30,
      approved: true,
    };
    await browser
      .post("/api/meetings")
      .set("Origin", origin)
      .send({ ...body, approved: false })
      .expect(400);
    await browser
      .post("/api/meetings")
      .set("Origin", origin)
      .send(body)
      .expect(201);
    await browser
      .post("/api/meetings")
      .set("Origin", origin)
      .send(body)
      .expect(200);
    await browser
      .post("/api/meetings")
      .set("Origin", origin)
      .send({ ...body, requestId: randomUUID() })
      .expect(409);
    await browser
      .post("/api/meetings")
      .set("Origin", origin)
      .send({
        ...body,
        requestId: randomUUID(),
        start: new Date(Date.now() - 86400000).toISOString(),
      })
      .expect(400);
  });
  it("refuses Google connections in demo and rejects unknown lead IDs", async () => {
    await browser
      .post("/api/google/connect")
      .set("Origin", origin)
      .send({})
      .expect(409);
    await browser
      .post("/api/leads/someone-elses-lead/research")
      .set("Origin", origin)
      .send({})
      .expect(404);
  });
});
