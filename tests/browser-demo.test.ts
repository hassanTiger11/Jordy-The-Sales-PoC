/// <reference types="vite/client" />
import { describe, expect, it, vi } from "vitest";
import {
  createBrowserDemoClient,
  browserDemoEnabled,
} from "../src/lib/browser-demo.js";
import { demoProfile } from "../shared/demo.js";
import type { WorkspaceView, Draft, Report } from "../shared/domain.js";

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("static demo without a backend", () => {
  it("keeps the browser adapter disabled in ordinary live/server builds", () => {
    expect(browserDemoEnabled).toBe(false);
  });
  it("persists profile edits in one tab and isolates other tabs", async () => {
    const tab = storage(),
      first = createBrowserDemoClient(tab),
      other = createBrowserDemoClient(storage());
    await first("/profile", {
      method: "PUT",
      body: { ...demoProfile, name: "Demo presenter" },
    });
    const reloaded =
      await createBrowserDemoClient(tab)<WorkspaceView>("/workspace");
    expect(reloaded.profile?.name).toBe("Demo presenter");
    expect((await other<WorkspaceView>("/workspace")).profile?.name).toBe(
      "Hassan",
    );
  });
  it("researches, drafts, approves a simulated send, and books without making network requests", async () => {
    const network = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("Network forbidden"));
    try {
      const request = createBrowserDemoClient(storage());
      const report = await request<{ report: Report }>(
        "/leads/demo-1/research",
        { method: "POST" },
      );
      expect(report.report.provider).toBe("demo");
      const { draft } = await request<{ draft: Draft }>("/leads/demo-1/draft", {
        method: "POST",
      });
      const content = {
        to: draft.to,
        subject: draft.subject,
        body: draft.body,
      };
      await expect(
        request(`/drafts/${draft.id}/send`, { method: "POST", body: {} }),
      ).rejects.toThrow();
      await expect(
        request(`/drafts/${draft.id}/send`, {
          method: "POST",
          body: { approved: true, content: { ...content, subject: "Changed" } },
        }),
      ).rejects.toThrow("changed");
      await request(`/drafts/${draft.id}/send`, {
        method: "POST",
        body: { approved: true, content },
      });
      const booking = {
        requestId: crypto.randomUUID(),
        leadId: "demo-1",
        title: "Demo discovery",
        attendee: draft.to,
        start: new Date(Date.now() + 4 * 86400000).toISOString(),
        minutes: 30,
        approved: true,
      };
      await request("/meetings", { method: "POST", body: booking });
      await request("/meetings", { method: "POST", body: booking });
      await expect(
        request("/meetings", {
          method: "POST",
          body: { ...booking, requestId: crypto.randomUUID() },
        }),
      ).rejects.toThrow("overlaps");
      const after = await request<WorkspaceView>("/workspace");
      expect(after.drafts.find((d) => d.id === draft.id)?.status).toBe("sent");
      expect(
        after.meetings.filter((m) => m.requestId === booking.requestId),
      ).toHaveLength(1);
      await expect(
        request("/google/connect", { method: "POST" }),
      ).rejects.toThrow("disabled");
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  });
});
