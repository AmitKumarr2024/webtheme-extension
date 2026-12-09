import { expect, test } from "@playwright/test";

function contrastRatio(foreground: string, background: string): number {
  function luminance(color: string): number {
    const values = color.startsWith("#")
      ? color
          .slice(1)
          .match(/.{2}/g)
          ?.map((channel) => parseInt(channel, 16))
      : color
          .match(/\d+(?:\.\d+)?/g)
          ?.slice(0, 3)
          .map(Number);
    if (!values || values.length < 3) {
      throw new Error(`Unsupported CSS color: ${color}`);
    }

    const channels = values.map((value) => {
      const normalized = value / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return (
      0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
    );
  }

  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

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

test("pricing and extension actions are clearly unavailable", async ({
  page,
}) => {
  await page.goto("/#pricing");

  await expect(page.locator(".price-card__availability")).toHaveText([
    "Coming soon",
    "Coming soon",
  ]);
  await expect(
    page.getByRole("button", { name: "Checkout coming soon" }),
  ).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Checkout coming soon" }).nth(0),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Checkout coming soon" }).nth(1),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Extension coming soon" }).first(),
  ).toHaveAttribute("href", "#install");
  await expect(
    page.getByRole("link", { name: /buy|upgrade|checkout/i }),
  ).toHaveCount(0);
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

test("footer policy links and static site resources resolve without console errors", async ({
  page,
}) => {
  const errors: string[] = [];
  const externalRequests: string[] = [];
  const localOrigin = "http://127.0.0.1:4174";
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== localOrigin) {
      externalRequests.push(request.url());
    }
  });

  await page.goto("/");
  await expect(page).toHaveTitle("Webpage Bulb — Your web, your way");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    /Take control of how you browse/,
  );
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/favicon.svg",
  );

  for (const [label, pathname, heading] of [
    ["Privacy Policy", "privacy.html", "Privacy Policy"],
    ["Terms", "terms.html", "Terms"],
    ["Refund Policy", "refunds.html", "Refund Policy"],
  ]) {
    const link = page.locator("footer").getByRole("link", { name: label });
    await expect(link).toHaveAttribute("href", pathname);
    await link.click();
    await expect(page).toHaveURL(
      new RegExp(`${pathname.replace(".", "\\.")}$`),
    );
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await page.goto("/");
  }

  for (const path of ["/favicon.svg", "/robots.txt"]) {
    const response = await page.request.get(path);
    expect(response.ok(), `${path} should resolve`).toBe(true);
  }

  const missingHashTargets = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href")?.slice(1))
        .filter((id) => !id || !document.getElementById(id)),
    );
  expect(missingHashTargets).toEqual([]);

  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test("keyboard focus is visible and text contrast holds for both system preferences", async ({
  page,
}) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.locator(".skip-link");
    await expect(skipLink).toBeFocused();

    const focusStyle = await skipLink.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focusStyle).toEqual({ outlineStyle: "solid", outlineWidth: "3px" });

    const contrastColors = await page
      .locator(".features-note")
      .first()
      .evaluate((element) => ({
        foreground: getComputedStyle(element).color,
        background: getComputedStyle(document.documentElement)
          .getPropertyValue("--ink")
          .trim(),
      }));
    expect(
      contrastRatio(contrastColors.foreground, contrastColors.background),
    ).toBeGreaterThanOrEqual(4.5);
  }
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
