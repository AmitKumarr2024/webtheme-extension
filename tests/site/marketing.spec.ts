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

test("mini-popup mode buttons receive clicks across their hit areas", async ({
  page,
}) => {
  await page.goto("/");

  const hitTargets = await page.evaluate(() => {
    const buttons = Array.from(
      document.querySelectorAll<HTMLButtonElement>(".mini-popup__modes button"),
    );
    return buttons.map((button) => {
      const rect = button.getBoundingClientRect();
      const points = [
        {
          name: "center",
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
        },
        { name: "top-edge", x: rect.x + rect.width / 2, y: rect.y + 1 },
        { name: "top-left-corner", x: rect.x + 8, y: rect.y + 8 },
      ];
      return {
        label: button.textContent?.trim(),
        points: points.map((point) => {
          const target = document.elementFromPoint(point.x, point.y);
          const hitButton = target?.closest("button");
          return {
            ...point,
            tag: target?.tagName ?? "none",
            className:
              typeof target?.className === "string"
                ? target.className
                : target?.getAttribute("class"),
            hitButton: hitButton?.textContent?.trim() ?? null,
          };
        }),
      };
    });
  });
  console.log("mini-popup elementFromPoint:", JSON.stringify(hitTargets));
  for (const button of hitTargets) {
    expect(
      button.points.every((point) => point.hitButton === button.label),
      `elementFromPoint should hit the ${button.label} button: ${JSON.stringify(button.points)}`,
    ).toBe(true);
  }

  const popupButtons = page.locator(".mini-popup__modes button");
  for (let index = 0; index < (await popupButtons.count()); index += 1) {
    const popupButton = popupButtons.nth(index);
    const label = (await popupButton.innerText()).trim();
    const opposite = label === "Light" ? "Dark" : "Light";
    const toolbarLabel = `Preview ${opposite.toLowerCase()} mode`;
    const toolbar = page.locator(".preview-toolbar");

    for (const pointName of ["center", "top-edge", "top-left-corner"]) {
      await toolbar
        .getByRole("button", { name: toolbarLabel, exact: true })
        .click();
      const box = await popupButton.boundingBox();
      expect(box).not.toBeNull();
      const point = {
        center: { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 },
        "top-edge": { x: box!.x + box!.width / 2, y: box!.y + 1 },
        "top-left-corner": { x: box!.x + 8, y: box!.y + 8 },
      }[pointName]!;
      await page.mouse.click(point.x, point.y);
      await expect(
        page.getByRole("group", {
          name: `Sample website in ${label.toLowerCase()} mode`,
        }),
      ).toBeVisible();
    }
  }
});

test("hero preview changes between light and dark", async ({ page }) => {
  await page.goto("/");

  const preview = page.getByRole("group", {
    name: "Sample website in light mode",
  });
  await expect(preview).toBeVisible();
  const initialBounds = await preview.boundingBox();
  const transitionDurations = await preview.evaluate((element) =>
    getComputedStyle(element)
      .transitionDuration.split(",")
      .map(
        (duration) =>
          parseFloat(duration) * (duration.trim().endsWith("ms") ? 1 : 1000),
      ),
  );
  expect(transitionDurations).toEqual([200, 200, 200]);
  await page
    .getByRole("button", { name: "Switch preview to dark mode" })
    .click();
  const darkPreview = page.getByRole("group", {
    name: "Sample website in dark mode",
  });
  await expect(darkPreview).toBeVisible();
  expect(await darkPreview.boundingBox()).toEqual(initialBounds);
  await expect(page.getByText("Previewing dark mode")).toBeVisible();
});

test("hero brightness control changes the mock page", async ({ page }) => {
  await page.goto("/");

  const sampleSite = page.locator(".sample-site");
  const initialFilter = await sampleSite.evaluate(
    (element) => getComputedStyle(element).filter,
  );
  await page.getByLabel("Brightness").press("End");
  await expect(page.locator(".mini-popup__state")).toContainText(
    "120% brightness",
  );
  await expect
    .poll(() =>
      sampleSite.evaluate((element) => getComputedStyle(element).filter),
    )
    .not.toBe(initialFilter);
});

test("hero preview controls respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const motion = await page.locator(".mini-popup").evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      animationDuration: style.animationDuration,
      transitionDuration: style.transitionDuration,
    };
  });
  expect(parseFloat(motion.animationDuration)).toBeLessThanOrEqual(0.001);
  expect(parseFloat(motion.transitionDuration)).toBeLessThanOrEqual(0.001);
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
  await expect(page.getByText("₹150", { exact: true })).toBeVisible();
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
    name: "Does Webpage Bulb work on every website?",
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
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://webpage-bulb.readzio-official.workers.dev/",
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    "content",
    "https://webpage-bulb.readzio-official.workers.dev/",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    "https://webpage-bulb.readzio-official.workers.dev/og-image.png",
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

test("responsive layouts fit and primary controls meet touch target size", async ({
  page,
}) => {
  const widthsToCheck = [360, 390, 768, 1280];

  for (const width of widthsToCheck) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");

    const layout = await page.evaluate(() => {
      const selectors = [
        ".site-header button",
        ".site-header a",
        ".hero__actions a",
        ".mini-popup__modes button",
        "#preview-brightness",
        ".faq-question",
        ".footer-column a",
        ".footer-bottom a",
        ".footer-support a",
      ];
      const targets = selectors.flatMap((selector) =>
        Array.from(document.querySelectorAll<HTMLElement>(selector))
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return (
              rect.width > 0 &&
              rect.height > 0 &&
              style.visibility !== "hidden" &&
              style.display !== "none"
            );
          })
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              name:
                element.getAttribute("aria-label") ||
                element.textContent?.trim().slice(0, 40) ||
                element.tagName,
              width: rect.width,
              height: rect.height,
            };
          }),
      );
      return {
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        popupToolbarBounds: (() => {
          const popup = document
            .querySelector(".mini-popup")
            ?.getBoundingClientRect();
          const toolbar = document
            .querySelector(".preview-toolbar")
            ?.getBoundingClientRect();
          return popup && toolbar
            ? {
                popup: [popup.left, popup.top, popup.right, popup.bottom],
                toolbar: [
                  toolbar.left,
                  toolbar.top,
                  toolbar.right,
                  toolbar.bottom,
                ],
              }
            : null;
        })(),
        popupToolbarOverlap: (() => {
          const popup = document
            .querySelector(".mini-popup")
            ?.getBoundingClientRect();
          const toolbar = document
            .querySelector(".preview-toolbar")
            ?.getBoundingClientRect();
          return Boolean(
            popup &&
            toolbar &&
            popup.left < toolbar.right &&
            popup.right > toolbar.left &&
            popup.top < toolbar.bottom &&
            popup.bottom > toolbar.top,
          );
        })(),
        overflowingElements: Array.from(
          document.querySelectorAll<HTMLElement>("body *"),
        )
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.right > window.innerWidth + 1;
          })
          .slice(0, 5)
          .map((element) => ({
            element: element.tagName.toLowerCase(),
            className: element.className,
            right: Math.round(element.getBoundingClientRect().right),
          })),
        targets,
      };
    });

    expect(
      layout.document,
      `horizontal overflow at ${width}px: ${JSON.stringify(layout.overflowingElements)}`,
    ).toBeLessThanOrEqual(layout.viewport);
    expect(
      layout.popupToolbarOverlap,
      `popup overlaps toolbar at ${width}px: ${JSON.stringify(layout.popupToolbarBounds)}`,
    ).toBe(false);
    for (const target of layout.targets) {
      expect(
        target.width,
        `${target.name} is too narrow at ${width}px`,
      ).toBeGreaterThanOrEqual(44);
      expect(
        target.height,
        `${target.name} is too short at ${width}px`,
      ).toBeGreaterThanOrEqual(44);
    }
  }
});
