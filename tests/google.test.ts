import { beforeEach, describe, expect, it, vi } from "vitest";
const provider = vi.hoisted(() => ({
  encrypted: "",
  update: vi.fn(),
  draftSend: vi.fn(),
  messageSend: vi.fn(),
  freebusy: vi.fn(),
  insert: vi.fn(),
}));
vi.mock("../server/store.js", () => ({
  readWorkspace: async () => ({ googleTokens: provider.encrypted }),
  mutateWorkspace: vi.fn(),
}));
vi.mock("googleapis", () => ({
  google: {
    auth: {
      OAuth2: class {
        setCredentials() {}
        on() {}
      },
    },
    gmail: () => ({
      users: {
        drafts: { update: provider.update, send: provider.draftSend },
        messages: { send: provider.messageSend },
      },
    }),
    calendar: () => ({
      freebusy: { query: provider.freebusy },
      events: { insert: provider.insert },
    }),
  },
}));
import { config } from "../server/config.js";
import {
  encryptTokens,
  sendGmail,
  bookGoogleMeeting,
} from "../server/google.js";
import { demoWorkspace } from "../server/fixtures.js";
beforeEach(() => {
  config.encryptionKey = "a".repeat(64);
  config.googleClientId = "test-only";
  config.googleClientSecret = "test-only";
  provider.encrypted = encryptTokens({ access_token: "test-only" });
  for (const spy of [
    provider.update,
    provider.draftSend,
    provider.messageSend,
    provider.freebusy,
    provider.insert,
  ])
    spy.mockReset();
});
describe("Google action contracts", () => {
  it("sends an existing Gmail draft without leaving another unsent copy", async () => {
    provider.update.mockResolvedValue({});
    provider.draftSend.mockResolvedValue({ data: { id: "sent-1" } });
    const draft = {
      ...demoWorkspace("test").drafts[0],
      gmailDraftId: "gmail-draft-1",
    };
    expect(await sendGmail("test", draft)).toBe("sent-1");
    expect(provider.update).toHaveBeenCalledTimes(1);
    expect(provider.draftSend.mock.calls[0][0].requestBody.id).toBe(
      "gmail-draft-1",
    );
    expect(provider.messageSend).not.toHaveBeenCalled();
    expect(provider.draftSend.mock.calls[0][1].retry).toBe(false);
  });
  it("does not send a calendar invitation when Google reports a conflict", async () => {
    const meeting = demoWorkspace("test").meetings[0];
    provider.freebusy.mockResolvedValue({
      data: {
        calendars: {
          primary: { busy: [{ start: meeting.start, end: meeting.end }] },
        },
      },
    });
    await expect(
      bookGoogleMeeting("test", meeting, "Asia/Riyadh"),
    ).rejects.toThrow("overlaps");
    expect(provider.insert).not.toHaveBeenCalled();
  });
});
