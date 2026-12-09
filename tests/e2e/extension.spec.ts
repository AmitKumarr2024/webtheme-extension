import { rm } from "node:fs/promises";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import type { LicenseState } from "../../src/shared/entitlement/license";
import type { SettingsData } from "../../src/shared/types";
import {
  emptySettings,
  getExtensionWorker,
  launchExtension,
  makeSettings,
  readExtensionSettings,
  writeExtensionState,
  type ExtensionSession,
} from "./extension-session";
import { startFixtureServer, type FixtureServer } from "./fixture-server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

test.describe("Webpage Bulb extension", () => {
  let fixtureServer: FixtureServer;
  let session: ExtensionSession;
  let context: BrowserContext;
  let fixtureHost: string;
  let openedPages: Page[] = [];

  test.beforeAll(async () => {
    fixtureServer = await startFixtureServer();
    session = await launchExtension();
    context = session.context;
    fixtureHost = new URL(fixtureServer.origin).hostname;
  });

  test.afterAll(async () => {
    await context?.close();
    await fixtureServer?.close();
    if (session?.userDataDirectory) {
      await rm(session.userDataDirectory, { recursive: true, force: true });
    }
  });

  test.beforeEach(async () => {
    openedPages = [];
    await writeExtensionState(context, emptySettings());
  });

  test.afterEach(async () => {
    await Promise.all(openedPages.map((page) => page.close()));
    openedPages = [];
  });

  async function openFixture(
    path: string,
    settings: SettingsData = emptySettings(),
    license?: LicenseState,
    colorScheme: "dark" | "light" = "light",
  ): Promise<Page> {
    await writeExtensionState(context, settings, license);
    const page = await context.newPage();
    openedPages.push(page);
    await page.emulateMedia({ colorScheme });
    await page.goto(`${fixtureServer.origin}${path}`);
    return page;
  }

  test("applies dark, light, auto, and off live without a popup", async () => {
    const page = await openFixture("/light", makeSettings(fixtureHost, "dark"));
    const filter = page.locator("#uwac-filter-theme");
    await expect(filter).toHaveCount(1);

    await writeExtensionState(context, makeSettings(fixtureHost, "off"));
    await expect(filter).toHaveCount(0);

    await page.goto(`${fixtureServer.origin}/dark`);
    await writeExtensionState(context, makeSettings(fixtureHost, "light"));
    await expect(filter).toHaveCount(1);

    await writeExtensionState(context, makeSettings(fixtureHost, "off"));
    await expect(filter).toHaveCount(0);

    await page.goto(`${fixtureServer.origin}/light`);
    await page.emulateMedia({ colorScheme: "dark" });
    await writeExtensionState(context, makeSettings(fixtureHost, "auto"));
    await expect(filter).toHaveCount(1);

    await page.emulateMedia({ colorScheme: "light" });
    await expect(filter).toHaveCount(0);
  });

  test("does not double-invert an already-dark page", async () => {
    const page = await openFixture("/dark", makeSettings(fixtureHost, "dark"));
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect(page.locator("#probe")).toHaveCSS(
      "color",
      "rgb(232, 232, 236)",
    );
  });

  test("persists per-site settings across reloads without opening the popup", async () => {
    const settings = makeSettings(fixtureHost, "dark");
    const page = await openFixture("/light", settings);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);

    await page.reload();

    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect(readExtensionSettings(context)).resolves.toMatchObject({
      sites: { [fixtureHost]: { mode: "dark" } },
    });
  });

  test("re-inverts media and continues to theme dynamic DOM content", async () => {
    const settings = makeSettings(fixtureHost, "dark");
    const mediaPage = await openFixture("/media", settings);
    for (const selector of ["img", "video", "canvas", "#background-image"]) {
      await expect
        .poll(() =>
          mediaPage
            .locator(selector)
            .evaluate((element) =>
              getComputedStyle(element).filter.includes("invert(1)"),
            ),
        )
        .toBe(true);
    }

    const dynamicPage = await openFixture("/dynamic", settings);
    await expect(dynamicPage.locator("#late-content")).toBeVisible();
    await expect(dynamicPage.locator("#uwac-filter-theme")).toHaveCount(1);
  });

  test("enforces Free versus Pro settings and persists custom CSS on CSP pages", async () => {
    const site = {
      enabled: true,
      mode: "sepia" as const,
      customCssEnabled: true,
      customCss:
        "#csp-target { color: rgb(0, 0, 255) !important; background-color: rgb(255, 255, 0) !important; }",
    };
    const freePage = await openFixture(
      "/csp",
      makeSettings(fixtureHost, "off", site),
    );
    await expect(freePage.locator("#csp-target")).toHaveCSS(
      "color",
      "rgb(20, 20, 20)",
    );
    await expect(freePage.locator("#uwac-filter-theme")).toHaveCount(0);

    const proLicense: LicenseState = {
      plan: "pro",
      key: "WEBPAGE-BULB-PRO",
      validatedAt: Date.now(),
    };
    await writeExtensionState(
      context,
      makeSettings(fixtureHost, "off", site),
      proLicense,
    );
    const options = await context.newPage();
    openedPages.push(options);
    await options.goto(
      `chrome-extension://${session.extensionId}/options/index.html`,
    );
    await options
      .getByRole("button", { name: `Allow CSS on ${fixtureHost}` })
      .click();
    await expect(
      options.getByText(`Site access granted for ${fixtureHost}.`),
    ).toBeVisible();

    await expect(freePage.locator("#csp-target")).toHaveCSS(
      "color",
      "rgb(0, 0, 255)",
    );

    await freePage.reload();
    await expect(freePage.locator("#csp-target")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 0)",
    );
  });

  test("shows the unsupported state when the popup UI has no supported active site", async () => {
    const page = await context.newPage();
    openedPages.push(page);
    await page.goto(
      `chrome-extension://${session.extensionId}/popup/index.html`,
    );
    await expect(
      page.getByRole("heading", { name: "This page can’t be customized" }),
    ).toBeVisible();
  });

  test("imports, exports, filters, and resets saved settings in options", async () => {
    const settings: SettingsData = {
      ...makeSettings(fixtureHost, "dark"),
      sites: {
        [fixtureHost]: { enabled: true, mode: "dark" },
        "guide.example": { enabled: true, mode: "light" },
        "store.example": { enabled: true, mode: "auto" },
      },
    };
    await writeExtensionState(context, settings);
    const page = await context.newPage();
    openedPages.push(page);
    await page.goto(
      `chrome-extension://${session.extensionId}/options/index.html`,
    );

    await page
      .getByRole("searchbox", { name: "Search saved sites" })
      .fill("guide");
    await expect(page.getByText("guide.example")).toBeVisible();
    await expect(page.getByText("store.example")).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Search saved sites" }).clear();

    await page.locator('input[type="file"]').setInputFiles({
      name: "settings.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          schemaVersion: 2,
          global: { enabled: true, defaultMode: "dark" },
          sites: {
            "imported.example": { enabled: true, mode: "light" },
          },
        }),
      ),
    });
    await expect(page.getByText("Settings imported.")).toBeVisible();
    await expect(page.getByText("imported.example")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export settings" }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(download.suggestedFilename()).toBe(
      "appearance-customizer-settings.json",
    );
    expect(downloadPath).not.toBeNull();

    await page.getByRole("button", { name: "Reset everything" }).click();
    await page.getByRole("button", { name: "Reset settings" }).click();
    await expect(page.getByText("No site overrides yet")).toBeVisible();
    await expect(readExtensionSettings(context)).resolves.toMatchObject({
      global: { enabled: true, defaultMode: "auto" },
      sites: {},
    });
  });

  test("toggles the site mode with the assigned keyboard shortcut", async () => {
    const page = await openFixture("/light", makeSettings(fixtureHost, "off"));
    const worker = await getExtensionWorker(context);
    const commands = await worker.evaluate(() => chrome.commands.getAll());
    const shortcut = commands.find(
      (command) => command.name === "toggle-site-theme",
    )?.shortcut;
    if (!shortcut) {
      test.skip(true, "Chrome did not assign the suggested shortcut.");
      return;
    }

    await worker.evaluate(() => {
      chrome.commands.onCommand.addListener((command) => {
        void chrome.storage.session.set({ phase5CommandProbe: command });
      });
    });
    await page.bringToFront();
    await page.keyboard.press(shortcut);
    await page.waitForTimeout(500);
    const dispatched = await worker.evaluate(async () => {
      const values = await chrome.storage.session.get("phase5CommandProbe");
      return values.phase5CommandProbe;
    });
    if (dispatched !== "toggle-site-theme") {
      test.skip(
        true,
        "Playwright's synthetic keypress did not dispatch a Chromium extension command.",
      );
      return;
    }

    await expect
      .poll(async () => {
        const settings = await readExtensionSettings(context);
        if (!isRecord(settings) || !isRecord(settings.sites)) {
          return undefined;
        }
        const site = settings.sites[fixtureHost];
        return isRecord(site) ? site.mode : undefined;
      })
      .toBe("dark");
  });

  test("measures startup apply, large-DOM recalculation, and popup heap", async () => {
    const baselinePage = await openFixture("/large-dom");
    const withoutThemeMs = await baselinePage.evaluate(() => {
      const items = Array.from(
        document.querySelectorAll<HTMLElement>(".dom-item"),
      );
      const start = performance.now();
      let checksum = 0;
      for (const item of items) {
        checksum += getComputedStyle(item).color.length;
      }
      return { duration: performance.now() - start, checksum };
    });

    const timings: number[] = [];
    await writeExtensionState(context, makeSettings(fixtureHost, "dark"));
    const page = await context.newPage();
    openedPages.push(page);
    page.on("console", (message) => {
      const match = message.text().match(/WEBPAGE_BULB_APPLY_PERF_MS:([\d.]+)/);
      if (match) {
        timings.push(Number(match[1]));
      }
    });
    await page.goto(`${fixtureServer.origin}/large-dom`);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect.poll(() => timings.length).toBeGreaterThan(0);

    const withThemeMs = await page.evaluate(() => {
      const items = Array.from(
        document.querySelectorAll<HTMLElement>(".dom-item"),
      );
      const start = performance.now();
      let checksum = 0;
      for (const item of items) {
        checksum += getComputedStyle(item).color.length;
      }
      return { duration: performance.now() - start, checksum };
    });

    const popup = await context.newPage();
    openedPages.push(popup);
    await popup.goto(
      `chrome-extension://${session.extensionId}/popup/index.html`,
    );
    const client = await context.newCDPSession(popup);
    await client.send("Performance.enable");
    const metrics = await client.send("Performance.getMetrics");
    const popupHeapBytes = metrics.metrics.find(
      (metric) => metric.name === "JSHeapUsedSize",
    )?.value;

    console.log(
      JSON.stringify({
        documentStartApplyMs: timings[0],
        styleRecalculation: {
          withThemeMs: withThemeMs.duration,
          withoutThemeMs: withoutThemeMs.duration,
          checksum: withThemeMs.checksum + withoutThemeMs.checksum,
        },
        popupHeapBytes,
      }),
    );
    expect(Number.isFinite(timings[0])).toBe(true);
    expect(withThemeMs.checksum + withoutThemeMs.checksum).toBeGreaterThan(0);
    expect((popupHeapBytes ?? 0) > 0).toBe(true);
  });
});
