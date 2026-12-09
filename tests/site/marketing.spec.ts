import { expect, test } from "@playwright/test";

test("hero preview changes between light and dark", async ({ page }) => {
  await page.goto("/");

  const preview = page.getByRole("group", {
    name: "Sample website in light mode",
  });
  await expect(preview).toBeVisible();
  await page
    .getByRole("button", { name: "Switch preview to dark mode" })
    .click();
  await expect(
    page.getByRole("group", { name: "Sample website in dark mode" }),
  ).toBeVisible();
  await expect(page.getByText("Previewing dark mode")).toBeVisible();
});

test("pricing is transparent that paid plans are unavailable", async ({
  page,
}) => {
  await page.goto("/#pricing");

  await expect(
    page.getByRole("heading", { name: "Simple Pricing. Better Browsing." }),
  ).toBeVisible();
  await expect(page.getByText("₹99", { exact: true })).toBeVisible();
  await expect(page.getByText("₹699", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/checkout and subscriptions are not available yet/i),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Checkout coming soon" }).first(),
  ).toBeDisabled();
});

test("FAQ accordion exposes answers and toggles by keyboard", async ({
  page,
}) => {
  await page.goto("/#faq");

  const question = page.getByRole("button", {
    name: "Does WEBPAGE-BULB work on every website?",
  });
  await expect(question).toHaveAttribute("aria-expanded", "true");
  await question.press("Enter");
  await expect(question).toHaveAttribute("aria-expanded", "false");
  await question.press("Space");
  await expect(question).toHaveAttribute("aria-expanded", "true");
});

test("mobile navigation opens and closes after navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const menuButton = page.getByRole("button", { name: "Open navigation" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Pricing" })
    .click();
  await expect(page).toHaveURL(/#pricing$/);
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toHaveAttribute("aria-expanded", "false");
});

test("legal routes render the matching policy", async ({ page }) => {
  await page.goto("/privacy.html");
  await expect(
    page.getByRole("heading", { name: "Privacy Policy" }),
  ).toBeVisible();
  await expect(page.getByText(/does not collect analytics/i)).toBeVisible();

  await page.goto("/terms.html");
  await expect(page.getByRole("heading", { name: "Terms" })).toBeVisible();

  await page.goto("/refunds.html");
  await expect(
    page.getByRole("heading", { name: "Refund Policy" }),
  ).toBeVisible();
  await expect(
    page.getByText(/does not currently accept payments/i),
  ).toBeVisible();
});

test("mobile layout does not overflow horizontally", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");

  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});
