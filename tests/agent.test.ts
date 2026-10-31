import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ create: vi.fn(), parse: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    responses = mocks;
  },
}));
import { researchLead } from "../server/agent.js";
import { config } from "../server/config.js";
import { demoProfile, makeDemoLeads } from "../server/fixtures.js";
beforeEach(() => {
  config.demo = false;
  config.openaiKey = "test-only";
  mocks.create.mockReset();
  mocks.parse.mockReset();
});
afterEach(() => {
  config.demo = true;
  config.openaiKey = undefined;
});
describe("grounded report pipeline", () => {
  it("requires web search, coalesces duplicate requests, and downgrades unsupported verified claims", async () => {
    mocks.create.mockResolvedValue({
      output_text:
        "A public vendor page was found, but no open tender could be established.",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              annotations: [
                {
                  type: "url_citation",
                  url: "https://afaq.example/vendors",
                  title: "Vendor registration",
                },
                {
                  type: "url_citation",
                  url: "javascript:alert(1)",
                  title: "Invalid citation",
                },
              ],
            },
          ],
        },
      ],
    });
    mocks.parse.mockResolvedValue({
      output_parsed: {
        summary: "A source-limited report.",
        fit: ["Industry alignment"],
        opportunities: [
          {
            title: "Unverified tender",
            detail: "Needs a buyer conversation.",
            status: "Verified",
            sourceUrl: "https://invented.example/tender",
          },
        ],
        strategy: [],
        caveats: ["No open tender verified."],
      },
    });
    const lead = makeDemoLeads()[0];
    const [first, second] = await Promise.all([
      researchLead(lead, demoProfile, "test-user"),
      researchLead(lead, demoProfile, "test-user"),
    ]);
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.parse).toHaveBeenCalledTimes(1);
    expect(mocks.create.mock.calls[0][0].tool_choice).toBe("required");
    expect(mocks.create.mock.calls[0][0].store).toBe(false);
    expect(first.sources).toEqual([
      { title: "Vendor registration", url: "https://afaq.example/vendors" },
    ]);
    expect(first.opportunities[0].status).toBe("Needs verification");
    expect(first.opportunities[0].sourceUrl).toBeNull();
    expect(second).toEqual(first);
    await researchLead({ ...lead, report: first }, demoProfile, "test-user");
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
});
