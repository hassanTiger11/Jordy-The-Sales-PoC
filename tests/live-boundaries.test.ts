import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import type { Workspace } from "../shared/domain.js";

const state = vi.hoisted(() => ({
  workspaces: new Map<string, Workspace>(),
  send: vi.fn(),
  book: vi.fn(),
}));
// Authentication is mocked only at the verified SDK boundary, never in app code.
vi.mock("@clerk/express", () => ({
  clerkMiddleware: () => (_req: unknown, _res: unknown, next: () => void) =>
    next(),
  getAuth: (req: { headers: { authorization?: string } }) => ({
    userId:
      req.headers.authorization === "Bearer user-a"
        ? "user-a"
        : req.headers.authorization === "Bearer user-b"
          ? "user-b"
          : null,
  }),
}));
vi.mock("../server/store.js", () => ({
  readWorkspace: async (id: string) =>
    structuredClone(state.workspaces.get(id)),
  mutateWorkspace: async (id: string, fn: (w: Workspace) => unknown) => {
    const next = structuredClone(state.workspaces.get(id)!);
    const result = fn(next);
    state.workspaces.set(id, next);
    return result;
  },
  resetDemo: vi.fn(),
}));
vi.mock("../server/google.js", async (original) => {
  const actual = await original<typeof import("../server/google.js")>();
  return {
    ...actual,
    authorizedGoogle: vi.fn().mockResolvedValue({}),
    sendGmail: state.send,
    bookGoogleMeeting: state.book,
  };
});
import { createApp } from "../server/app.js";
import { config } from "../server/config.js";
import { demoWorkspace } from "../server/fixtures.js";
const origin = "http://localhost:5173";
beforeEach(() => {
  config.demo = false;
  state.workspaces.clear();
  state.workspaces.set("user-a", demoWorkspace("user-a"));
  state.workspaces.set("user-b", demoWorkspace("user-b"));
  state.send.mockReset();
  state.book.mockReset();
});
describe("live API boundaries with mocked external services", () => {
  it("rejects an unauthenticated workspace request", async () => {
    await request(createApp()).get("/api/workspace").expect(401);
  });
  it("uses authenticated ownership and never accepts a payload owner", async () => {
    const app = createApp();
    const own = state.workspaces.get("user-a")!;
    own.drafts[0].id = "private-user-a-draft";
    const result = await request(app)
      .get("/api/workspace?userId=user-a")
      .set("Authorization", "Bearer user-b")
      .expect(200);
    expect(result.body.userId).toBe("user-b");
    await request(app)
      .post("/api/drafts/private-user-a-draft/send")
      .set("Authorization", "Bearer user-b")
      .set("Origin", origin)
      .send({
        approved: true,
        content: {
          to: own.drafts[0].to,
          subject: own.drafts[0].subject,
          body: own.drafts[0].body,
        },
        userId: "user-a",
      })
      .expect(404);
    expect(state.send).not.toHaveBeenCalled();
  });
  it("persists uncertain delivery and prevents a second provider call after a timeout", async () => {
    state.send.mockRejectedValue(new Error("Transport timed out"));
    const app = createApp(),
      draft = state.workspaces.get("user-a")!.drafts[0],
      body = {
        approved: true,
        content: { to: draft.to, subject: draft.subject, body: draft.body },
      };
    await request(app)
      .post(`/api/drafts/${draft.id}/send`)
      .set("Authorization", "Bearer user-a")
      .set("Origin", origin)
      .send(body)
      .expect(502);
    expect(state.workspaces.get("user-a")!.drafts[0].status).toBe("uncertain");
    await request(app)
      .post(`/api/drafts/${draft.id}/send`)
      .set("Authorization", "Bearer user-a")
      .set("Origin", origin)
      .send(body)
      .expect(409);
    expect(state.send).toHaveBeenCalledTimes(1);
  });
  it("reserves an uncertain booking and blocks duplicate invitations", async () => {
    state.book.mockRejectedValue(new Error("Transport timed out"));
    const app = createApp(),
      body = {
        requestId: randomUUID(),
        leadId: "demo-1",
        title: "Agreed discovery call",
        attendee: "maha@afaqdigital.example",
        start: new Date(Date.now() + 5 * 86400000).toISOString(),
        minutes: 30,
        approved: true,
      };
    await request(app)
      .post("/api/meetings")
      .set("Authorization", "Bearer user-a")
      .set("Origin", origin)
      .send(body)
      .expect(502);
    await request(app)
      .post("/api/meetings")
      .set("Authorization", "Bearer user-a")
      .set("Origin", origin)
      .send(body)
      .expect(409);
    expect(state.book).toHaveBeenCalledTimes(1);
    expect(
      state.workspaces
        .get("user-a")!
        .meetings.find((m) => m.requestId === body.requestId)?.status,
    ).toBe("uncertain");
  });
});
