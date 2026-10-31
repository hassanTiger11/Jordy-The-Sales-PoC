import { afterEach, describe, it, expect, vi } from "vitest";
import { config } from "../server/config.js";
import { searchApollo, enrichContact } from "../server/apollo.js";
import { demoProfile } from "../server/fixtures.js";
afterEach(() => vi.unstubAllGlobals());
describe("Apollo provider contract", () => {
  it("uses current search filters, groups buyers, and does not invent contact emails or headcount", async () => {
    const old = config.apolloKey;
    config.apolloKey = "test-only";
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        people: [
          {
            id: "p1",
            first_name: "Maha",
            last_name_obfuscated: "A.",
            title: "Procurement Director",
            organization: {
              id: "org1",
              name: "Afaq",
              primary_domain: "afaq.example",
            },
          },
          {
            id: "p2",
            first_name: "Faisal",
            title: "IT Director",
            organization: {
              id: "org1",
              name: "Afaq",
              primary_domain: "afaq.example",
            },
          },
        ],
        total_entries: 2,
      }),
    });
    vi.stubGlobal("fetch", fetch);
    try {
      const result = await searchApollo(demoProfile);
      expect(result.leads).toHaveLength(1);
      expect(result.leads[0].contacts).toHaveLength(2);
      expect(result.leads[0].contacts[0].email).toBeUndefined();
      expect(result.leads[0].employees).toBeNull();
      expect(fetch.mock.calls[0][0]).toContain("mixed_people/api_search");
      expect(
        JSON.parse(fetch.mock.calls[0][1].body).organization_industries,
      ).toEqual(demoProfile.industries);
    } finally {
      config.apolloKey = old;
    }
  });
  it("returns an actionable error for unavailable provider access", async () => {
    const old = config.apolloKey;
    config.apolloKey = "test-only";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 403 }),
    );
    try {
      await expect(
        enrichContact({ id: "p1", name: "Buyer", title: "Director" }),
      ).rejects.toThrow("permissions");
    } finally {
      config.apolloKey = old;
    }
  });
});
