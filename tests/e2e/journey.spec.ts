import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

const apiCalls = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.config.metadata.staticDemo) {
    const calls: string[] = [];
    apiCalls.set(page, calls);
    await page.route("**/api/**", (route) => {
      calls.push(route.request().url());
      return route.abort();
    });
  }
});
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.config.metadata.staticDemo)
    expect(apiCalls.get(page)).toEqual([]);
});
test("the full prospect-to-conversation demo works", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "You do the selling. Jordy does the groundwork.",
    }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Explore the demo", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your next conversation starts here." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Research Afaq Digital", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Prepare research brief", exact: true })
    .click();
  await expect(
    page.getByText("Illustrative demo brief", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Draft outreach", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Good outreach sounds like you." }),
  ).toBeVisible();
  await page
    .getByLabel("Subject", { exact: true })
    .fill("A conversation about your priorities");
  await page
    .getByRole("button", { name: "Review & send", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Approve demo send", exact: true })
    .click();
  await expect(
    page.getByText("Demo email sent. No real message was delivered.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("tab", { name: /Sent messages/ }).click();
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue(
    "A conversation about your priorities",
  );
  await page.getByRole("link", { name: "Calendar", exact: true }).click();
  await page
    .getByRole("button", { name: "Schedule a meeting", exact: true })
    .click();
  const future = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Date & time", { exact: true }).fill(`${future}T14:00`);
  await page
    .getByLabel(
      "Approve creating a simulated demo meeting. No invitation will be sent.",
    )
    .check();
  await page
    .getByRole("button", { name: "Create demo meeting", exact: true })
    .click();
  await expect(
    page.getByText("Demo meeting scheduled. No invitation was sent.", {
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Company profile", exact: true })
    .click();
  await page
    .getByLabel("Company name", { exact: true })
    .fill("My test company");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Who’s your ideal customer?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Make Jordy sound like you." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/app\/profile$/);
  await page
    .getByRole("button", { name: "Save profile & find leads", exact: true })
    .click();
  await expect(page).toHaveURL(/\/app\/leads$/);
  await page
    .getByRole("link", { name: "Company profile", exact: true })
    .click();
  await expect(page.getByLabel("Company name", { exact: true })).toHaveValue(
    "My test company",
  );
});
test("mobile pages and navigation do not overflow the viewport", async ({
  page,
}) => {
  await page.goto("/app/leads");
  await expect(
    page.getByRole("heading", { name: "Your next conversation starts here." }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await page
    .getByRole("button", { name: "Find matching leads", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Find your matching leads" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("link", { name: "Connections", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your tools, working together." }),
  ).toBeVisible();
});

test("the static demo survives a reload and can reset its sample data", async ({
  page,
}, testInfo) => {
  test.skip(
    !testInfo.config.metadata.staticDemo,
    "Static demo persistence check",
  );
  await page.goto("/app/leads");
  await expect(page.locator(".workspace-name strong")).toHaveText("Humain");
  await page
    .getByRole("button", { name: "Save Afaq Digital", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Unsave Afaq Digital", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Unsave Afaq Digital", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Connections", exact: true }).click();
  await page
    .getByRole("button", { name: "Reset demo workspace", exact: true })
    .click();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  await page.getByRole("link", { name: "Matching leads", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Save Afaq Digital", exact: true }),
  ).toBeVisible();
});
