import { describe, it, expect } from "vitest";
import { rankLead, profileSchema, draftEditSchema } from "../shared/domain.js";
import { demoProfile, makeDemoLeads } from "../server/fixtures.js";
import { mimeMessage } from "../server/google.js";
describe("lead qualification and input boundaries", () => {
  it("ranks a complete ideal fit at 100 and explains every point", () => {
    const result = rankLead(makeDemoLeads()[0], demoProfile);
    expect(result.score).toBe(100);
    expect(result.breakdown.reduce((n, p) => n + p.points, 0)).toBe(
      result.score,
    );
  });
  it("does not reward missing company and buyer evidence", () => {
    const lead = {
      ...makeDemoLeads()[0],
      industry: "Unknown",
      location: "Unknown",
      employees: null,
      contacts: [],
      description: "Unknown",
      keywords: [],
    };
    expect(rankLead(lead, demoProfile).score).toBe(0);
  });
  it("does not award keyword points when no keywords were specified", () => {
    const result = rankLead(makeDemoLeads()[0], {
      ...demoProfile,
      keywords: [],
    });
    expect(result.score).toBe(80);
  });
  it("rejects invalid timezones, employee ranges, and empty targeting", () => {
    expect(
      profileSchema.safeParse({ ...demoProfile, timezone: "Mars/Olympus" })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ ...demoProfile, employeeRanges: ["large"] })
        .success,
    ).toBe(false);
    expect(
      profileSchema.safeParse({ ...demoProfile, industries: [] }).success,
    ).toBe(false);
  });
  it("rejects email header injection and preserves multilingual bodies", () => {
    expect(
      draftEditSchema.safeParse({
        to: "buyer@example.com",
        subject: "hello\r\nBcc: other@example.com",
        body: "A normal message body",
      }).success,
    ).toBe(false);
    expect(() =>
      mimeMessage({
        to: "buyer@example.com\r\nBcc: x@example.com",
        subject: "Hi",
        body: "test",
      }),
    ).toThrow();
    const body = "مرحباً، هل يناسبكم لقاء تعارفي؟";
    const raw = Buffer.from(
      mimeMessage({ to: "buyer@example.com", subject: "محادثة تعارف", body }),
      "base64url",
    ).toString("utf8");
    expect(
      Buffer.from(raw.split("\r\n\r\n")[1], "base64").toString("utf8"),
    ).toBe(body);
  });
});
