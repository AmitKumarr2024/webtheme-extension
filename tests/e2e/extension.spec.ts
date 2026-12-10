import { rm } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import type { LicenseState } from "../../src/shared/entitlement/license";
import type { SettingsData } from "../../src/shared/types";
import type { AnalysisPortEvent } from "../../src/content/analysis/types";
import { auditVisibleContrast } from "../utils/contrast-audit";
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

function relativeLuminance(color: string): number {
  const channels = color
    .match(/[\d.]+/g)
    ?.slice(0, 3)
    .map(Number);
  if (!channels || channels.length !== 3) {
    throw new Error(`Unsupported computed color: ${color}`);
  }

  const linear = channels.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground);
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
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

  async function setAdaptiveAnalysis(tabId: number, enabled: boolean) {
    const worker = await getExtensionWorker(context);
    await worker.evaluate(
      ({ targetTabId, adaptive }) =>
        new Promise<void>((resolve, reject) => {
          const port = chrome.tabs.connect(targetTabId, {
            name: "webpage-bulb-analysis",
          });
          const timeout = setTimeout(() => {
            port.disconnect();
            reject(new Error("Timed out waiting for analysis state."));
          }, 5000);
          port.onMessage.addListener((message: AnalysisPortEvent) => {
            if (
              message.type === "analysis:state" &&
              message.snapshot.adaptive === adaptive
            ) {
              clearTimeout(timeout);
              port.disconnect();
              resolve();
            }
          });
          port.postMessage({
            type: "analysis:adaptive",
            enabled: adaptive,
          });
        }),
      { targetTabId: tabId, adaptive: enabled },
    );
  }

  async function waitForDeepAnalysis(tabId: number): Promise<void> {
    const worker = await getExtensionWorker(context);
    await worker.evaluate(
      (targetTabId) =>
        new Promise<void>((resolve, reject) => {
          const port = chrome.tabs.connect(targetTabId, {
            name: "webpage-bulb-analysis",
          });
          const timeout = setTimeout(() => {
            port.disconnect();
            reject(new Error("Timed out waiting for automatic deep analysis."));
          }, 30000);
          port.onMessage.addListener((message: AnalysisPortEvent) => {
            if (
              message.type === "analysis:state" &&
              message.snapshot.runMode === "deep" &&
              message.snapshot.status === "ready" &&
              message.snapshot.progress === 100
            ) {
              clearTimeout(timeout);
              port.disconnect();
              resolve();
            }
          });
          port.postMessage({ type: "analysis:state" });
        }),
      tabId,
    );
  }

  async function getActiveTabId(): Promise<number> {
    const worker = await getExtensionWorker(context);
    const tabId = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return tab?.id;
    });
    if (typeof tabId !== "number") {
      throw new Error("Unable to identify the active test tab.");
    }
    return tabId;
  }

  async function getBadge(tabId: number) {
    const worker = await getExtensionWorker(context);
    return worker.evaluate(
      async (activeTabId) => ({
        text: await chrome.action.getBadgeText({ tabId: activeTabId }),
        background: await chrome.action.getBadgeBackgroundColor({
          tabId: activeTabId,
        }),
      }),
      tabId,
    );
  }

  test("keeps toolbar status per tab through switching, refresh, SPA, and unsupported pages", async () => {
    const settings = makeSettings(fixtureHost, "dark");
    settings.sites.localhost = { enabled: true, mode: "light" };

    const darkPage = await openFixture("/light", settings);
    const darkTabId = await getActiveTabId();
    await expect(darkPage.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect
      .poll(() => getBadge(darkTabId))
      .toEqual({ text: "ON", background: [22, 128, 60, 255] });

    const lightPage = await context.newPage();
    openedPages.push(lightPage);
    const localOrigin = new URL(fixtureServer.origin);
    localOrigin.hostname = "localhost";
    await lightPage.goto(`${localOrigin.origin}/light`);
    const lightTabId = await getActiveTabId();
    await expect(lightPage.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect
      .poll(() => getBadge(lightTabId))
      .toEqual({ text: "ON", background: [37, 99, 235, 255] });
    expect(await getBadge(darkTabId)).toEqual({
      text: "ON",
      background: [22, 128, 60, 255],
    });

    await lightPage.evaluate(() => history.pushState({}, "", "/spa-route"));
    await expect
      .poll(() => getBadge(lightTabId))
      .toEqual({ text: "ON", background: [37, 99, 235, 255] });

    await darkPage.bringToFront();
    await expect
      .poll(() => getBadge(darkTabId))
      .toEqual({ text: "ON", background: [22, 128, 60, 255] });
    await darkPage.reload();
    await expect(darkPage.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect
      .poll(() => getBadge(darkTabId))
      .toEqual({ text: "ON", background: [22, 128, 60, 255] });

    settings.sites[fixtureHost] = { enabled: false, mode: "dark" };
    await writeExtensionState(context, settings);
    await expect(darkPage.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect
      .poll(() => getBadge(darkTabId))
      .toEqual({ text: "OFF", background: [107, 114, 128, 255] });

    const unsupportedPage = await context.newPage();
    openedPages.push(unsupportedPage);
    await unsupportedPage.goto("data:text/html,<title>Unsupported</title>");
    const unsupportedTabId = await getActiveTabId();
    await expect
      .poll(() => getBadge(unsupportedTabId))
      .toEqual({ text: "—", background: [107, 114, 128, 255] });
  });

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
    await expect(filter).toHaveCount(1);
    await expect
      .poll(() => filter.evaluate((element) => element.textContent ?? ""))
      .toContain("color-scheme: light");
  });

  test("leaves a new site untouched, then fully restores it when dark mode is turned off", async () => {
    const page = await openFixture("/light");
    const original = await page.locator("#probe").evaluate((element) => ({
      color: getComputedStyle(element).color,
      background: getComputedStyle(document.body).backgroundColor,
      filter: getComputedStyle(document.documentElement).filter,
    }));

    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect(page.locator("[data-webpage-bulb-shadow-style]")).toHaveCount(
      0,
    );
    expect(original.filter).toBe("none");

    await writeExtensionState(context, makeSettings(fixtureHost, "dark"));
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);

    const site = makeSettings(fixtureHost, "dark");
    site.sites[fixtureHost] = { enabled: false, mode: "dark" };
    await writeExtensionState(context, site);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect(page.locator("[data-webpage-bulb-shadow-style]")).toHaveCount(
      0,
    );
    await expect
      .poll(() =>
        page.locator("#probe").evaluate((element) => ({
          color: getComputedStyle(element).color,
          background: getComputedStyle(document.body).backgroundColor,
          filter: getComputedStyle(document.documentElement).filter,
        })),
      )
      .toEqual(original);
  });

  test("does not apply a theme to an already-dark site", async () => {
    const page = await openFixture("/dark", makeSettings(fixtureHost, "dark"));

    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect(page.locator("#probe")).toHaveCSS(
      "color",
      "rgb(232, 232, 236)",
    );
    await expect(page.locator("#probe")).toHaveCSS(
      "background-color",
      "rgba(0, 0, 0, 0)",
    );
  });

  test("audits contrast before and after dark mode across realistic site fixtures", async () => {
    test.setTimeout(120000);
    const fixtures = [
      ["/article", "article/blog"],
      ["/docs", "documentation and code"],
      ["/dashboard", "dashboard, cards, and tables"],
      ["/form", "form controls and states"],
      ["/dark", "already-dark"],
    ] as const;
    const results: Array<{
      fixture: string;
      before: number;
      after: number;
      skipped: number;
    }> = [];

    for (const [path, name] of fixtures) {
      const page = await openFixture(path);
      const before = await page.evaluate(auditVisibleContrast);
      if (path === "/dashboard") {
        await page.evaluate(() => {
          const hiddenNavigation = document.createElement("div");
          hiddenNavigation.hidden = true;
          hiddenNavigation.innerHTML = Array.from(
            { length: 220 },
            () => "<span></span>",
          ).join("");
          document.body.prepend(hiddenNavigation);
        });
      }
      await writeExtensionState(context, makeSettings(fixtureHost, "dark"));
      if (path === "/dark") {
        await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
      } else {
        await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
        await waitForDeepAnalysis(await getActiveTabId());
      }
      if (path === "/article") {
        await page.getByRole("link", { name: "Stories" }).hover();
      }
      if (path === "/form") {
        await page.locator('input[placeholder="Your name"]').focus();
      }
      const after = await page.evaluate(auditVisibleContrast);
      if (path === "/dashboard") {
        await expect(page.locator(".card")).toHaveCount(3);
        for (const card of await page.locator(".card").all()) {
          await expect(card).toHaveAttribute(
            "data-webpage-bulb-analysis",
            /surface/,
          );
          await expect(card).not.toHaveCSS(
            "background-color",
            "rgb(255, 255, 255)",
          );
        }
      }
      results.push({
        fixture: name,
        before: before.violations.length,
        after: after.violations.length,
        skipped: after.skippedBackgrounds.length,
      });
      expect(
        after.violations,
        `${name}: ${JSON.stringify(after.violations.slice(0, 8))}`,
      ).toHaveLength(0);
      if (path === "/article") {
        expect(after.skippedBackgrounds.length).toBeGreaterThan(0);
      }
    }

    console.log("Contrast audit before/after:", results);
  });

  test("applies classified colors without filtering the document", async () => {
    const page = await openFixture("/light", makeSettings(fixtureHost, "dark"));
    const style = page.locator("#uwac-filter-theme");
    await expect(style).toHaveCount(1);
    await expect(style).not.toContainText("filter:");
    await expect(page.locator("html")).toHaveCSS("filter", "none");
    await expect(page.locator("#probe")).toHaveCSS(
      "color",
      "rgb(232, 234, 240)",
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

  test("preserves media and adaptively themes only new dynamic elements", async () => {
    const settings = makeSettings(fixtureHost, "dark");
    const mediaPage = await openFixture("/media", settings);
    for (const selector of ["img", "video", "canvas", "#background-image"]) {
      await expect
        .poll(() =>
          mediaPage
            .locator(selector)
            .evaluate((element) => getComputedStyle(element).filter),
        )
        .toBe("none");
    }

    const dynamicPage = await openFixture("/dynamic", settings);
    await expect(dynamicPage.locator("#late-content")).toBeVisible();
    await expect(dynamicPage.locator("#uwac-filter-theme")).toHaveCount(1);
    const worker = await getExtensionWorker(context);
    const tabId = await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      return tab?.id;
    });
    if (typeof tabId !== "number") {
      throw new Error("Unable to identify the active test tab.");
    }
    await setAdaptiveAnalysis(tabId, true);

    await dynamicPage.evaluate(() => {
      const button = document.createElement("button");
      button.id = "adaptive-late-button";
      button.textContent = "Dynamic action";
      document.querySelector("main")?.append(button);
    });
    await expect
      .poll(() =>
        dynamicPage
          .locator("#adaptive-late-button")
          .getAttribute("data-webpage-bulb-analysis"),
      )
      .toContain("button");
    await expect(dynamicPage.locator("html")).toHaveCSS("filter", "none");
  });

  test("themes YouTube interface hosts while preserving branding and media", async () => {
    const youtubeFixture = await readFile(
      new URL("./fixtures/youtube.html", import.meta.url),
      "utf8",
    );
    const timings: number[] = [];
    await writeExtensionState(context, makeSettings("youtube.com", "dark"));
    const page = await context.newPage();
    openedPages.push(page);
    page.on("console", (message) => {
      const match = message.text().match(/WEBPAGE_BULB_APPLY_PERF_MS:([\d.]+)/);
      if (match) {
        timings.push(Number(match[1]));
      }
    });
    await page.route(/^https:\/\/youtube\.com\//, (route) =>
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: youtubeFixture.replace("<html dark>", "<html>"),
      }),
    );
    await page.goto("https://youtube.com/");

    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect(page.locator("#like")).toBeVisible();
    await expect(page.locator("#dislike")).toBeVisible();
    await expect(page.locator("#comments")).toBeVisible();
    await expect(page.locator("#share")).toBeVisible();
    await expect(page.locator("#remix")).toBeVisible();
    await expect(page.locator("#subscribe")).toBeVisible();
    await expect(page.locator("#more")).toBeVisible();
    await expect.poll(() => timings.length).toBeGreaterThan(0);

    const darkAppearance = await page.evaluate(() => {
      const app = document.querySelector<HTMLElement>("#app");
      const masthead = document.querySelector<HTMLElement>("#masthead");
      const mastheadBackground = document.querySelector<HTMLElement>(
        "#masthead #background",
      );
      const sidebar = document.querySelector<HTMLElement>("#sidebar");
      const searchbox = document.querySelector<HTMLElement>("#searchbox");
      const menuIcon = document.querySelector<HTMLElement>("#menu-icon");
      const search = document
        .querySelector("#searchbox")
        ?.shadowRoot?.querySelector<HTMLInputElement>("#search-input");
      const actions = document
        .querySelector("#shorts-actions")
        ?.shadowRoot?.querySelectorAll<HTMLButtonElement>("button");
      const logoPath =
        document.querySelector<SVGPathElement>("#youtube-logo path");
      const video = document.querySelector<HTMLVideoElement>("#shorts-video");
      const thumbnail = document.querySelector<HTMLImageElement>("#thumbnail");

      if (
        !app ||
        !masthead ||
        !mastheadBackground ||
        !sidebar ||
        !searchbox ||
        !menuIcon ||
        !search ||
        !actions ||
        !logoPath
      ) {
        throw new Error("YouTube fixture components were not initialized.");
      }

      return {
        htmlFilter: getComputedStyle(document.documentElement).filter,
        appBackground: getComputedStyle(app).backgroundColor,
        headerBackground: getComputedStyle(masthead).backgroundColor,
        mastheadSurfaceBackground:
          getComputedStyle(mastheadBackground).backgroundColor,
        menuIconColor: getComputedStyle(menuIcon).color,
        searchboxColor: getComputedStyle(searchbox).color,
        logoWordmarkColor: getComputedStyle(
          document.querySelector("#logo-wordmark")!,
        ).color,
        sidebarBackground: getComputedStyle(sidebar).backgroundColor,
        search: {
          background: getComputedStyle(search).backgroundColor,
          color: getComputedStyle(search).color,
        },
        actions: Array.from(actions).map((button) => {
          const icon = button.querySelector("yt-icon svg");
          return {
            label: button.textContent?.trim() ?? "",
            background: getComputedStyle(button).backgroundColor,
            color: getComputedStyle(button).color,
            iconFill: icon ? getComputedStyle(icon).fill : "",
          };
        }),
        logoFill: getComputedStyle(logoPath).fill,
        videoFilter: video ? getComputedStyle(video).filter : "",
        thumbnailFilter: thumbnail ? getComputedStyle(thumbnail).filter : "",
        nativeDarkAttribute: document.documentElement.hasAttribute("dark"),
      };
    });

    expect(darkAppearance.htmlFilter).toBe("none");
    expect(darkAppearance.appBackground).toBe("rgb(15, 15, 15)");
    expect(darkAppearance.headerBackground).toBe("rgb(15, 15, 15)");
    expect(darkAppearance.mastheadSurfaceBackground).toBe("rgb(15, 15, 15)");
    expect(darkAppearance.menuIconColor).toBe("rgb(241, 241, 241)");
    expect(darkAppearance.searchboxColor).toBe("rgb(241, 241, 241)");
    expect(darkAppearance.logoWordmarkColor).toBe("rgb(241, 241, 241)");
    expect(darkAppearance.sidebarBackground).toBe("rgb(15, 15, 15)");
    expect(darkAppearance.search.background).toBe("rgb(33, 33, 33)");
    expect(darkAppearance.logoFill).toBe("rgb(255, 0, 0)");
    expect(darkAppearance.videoFilter).toBe("none");
    expect(darkAppearance.thumbnailFilter).toBe("none");
    expect(darkAppearance.nativeDarkAttribute).toBe(true);
    for (const action of darkAppearance.actions) {
      expect(action.label).not.toBe("");
      expect(
        contrastRatio(action.color, action.background),
      ).toBeGreaterThanOrEqual(4.5);
      if (action.iconFill) {
        expect(action.iconFill).toBe(action.color);
      }
    }

    await writeExtensionState(context, makeSettings("youtube.com", "light"));
    await expect
      .poll(() =>
        page
          .locator("#masthead")
          .evaluate((element) => getComputedStyle(element).backgroundColor),
      )
      .toBe("rgb(255, 255, 255)");
    const lightSearchColors = await page
      .locator("#searchbox")
      .evaluate((element) => {
        const search = element.shadowRoot?.querySelector("input");
        if (!search) {
          throw new Error("YouTube search input was not initialized.");
        }
        return {
          background: getComputedStyle(search).backgroundColor,
          color: getComputedStyle(search).color,
        };
      });
    expect(lightSearchColors).toEqual({
      background: "rgb(242, 242, 242)",
      color: "rgb(15, 15, 15)",
    });
    await expect
      .poll(() =>
        page
          .locator("#logo-wordmark")
          .evaluate((element) => getComputedStyle(element).color),
      )
      .toBe("rgb(15, 15, 15)");
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(false);
    const lightActionColors = await page
      .locator("#shorts-actions")
      .evaluate((element) =>
        Array.from(
          element.shadowRoot?.querySelectorAll<HTMLButtonElement>("button") ??
            [],
        ).map((button) => ({
          background: getComputedStyle(button).backgroundColor,
          color: getComputedStyle(button).color,
        })),
      );
    for (const action of lightActionColors) {
      expect(
        contrastRatio(action.color, action.background),
      ).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      await page
        .locator("#youtube-logo path")
        .first()
        .evaluate((element) => getComputedStyle(element).fill),
    ).toBe("rgb(255, 0, 0)");
    await writeExtensionState(context, makeSettings("youtube.com", "off"));
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(false);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await page.evaluate(() => document.documentElement.removeAttribute("dark"));
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(false);
    await writeExtensionState(context, makeSettings("youtube.com", "light"));
    await page.reload();
    await expect
      .poll(() =>
        page
          .locator("#sidebar")
          .evaluate((element) => getComputedStyle(element).backgroundColor),
      )
      .toBe("rgb(255, 255, 255)");
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);

    console.log(`YOUTUBE_APPLY_PERF_MS:${timings[0]}`);
  });

  test("keeps YouTube styles through routes and SPA-loaded components without reinjection", async () => {
    const youtubeFixture = await readFile(
      new URL("./fixtures/youtube.html", import.meta.url),
      "utf8",
    );
    await writeExtensionState(context, makeSettings("youtube.com", "dark"));
    const page = await context.newPage();
    openedPages.push(page);
    await page.route(/^https:\/\/youtube\.com\//, (route) => {
      const isNativeDark = new URL(route.request().url()).searchParams.has(
        "native-dark",
      );
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: isNativeDark
          ? youtubeFixture
          : youtubeFixture.replace("<html dark>", "<html>"),
      });
    });
    await page.setViewportSize({ width: 360, height: 800 });

    for (const path of [
      "/",
      "/shorts/",
      "/watch?v=fixture",
      "/results?search_query=test",
      "/feed/subscriptions",
    ]) {
      await page.goto(`https://youtube.com${path}`);
      await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
      await expect(page.locator("#masthead")).toBeVisible();
      await expect(page.locator("#sidebar")).toBeVisible();
      const widths = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
      }));
      expect(widths.document).toBeLessThanOrEqual(widths.viewport);
    }

    await page.goto("https://youtube.com/?native-dark");
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(true);

    await page.goto("https://youtube.com/?native-light");
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await expect
      .poll(() =>
        page
          .locator("#masthead")
          .evaluate((element) => getComputedStyle(element).backgroundColor),
      )
      .toBe("rgb(15, 15, 15)");
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(true);
    await page.evaluate(() => document.documentElement.removeAttribute("dark"));
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(true);

    await page.evaluate(() => {
      history.pushState({}, "", "/shorts/next");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(page.locator("#spa-loaded-reel")).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator("#spa-loaded-reel")
          .evaluate((element) =>
            getComputedStyle(element).getPropertyValue(
              "--yt-spec-base-background",
            ),
          ),
      )
      .toBe("#0f0f0f");
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await writeExtensionState(context, makeSettings("youtube.com", "off"));
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.hasAttribute("dark")),
      )
      .toBe(false);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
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
    await expect(
      page.locator(".site-row__hostname", { hasText: "guide.example" }),
    ).toBeVisible();
    await expect(
      page.locator(".site-row__hostname", { hasText: "store.example" }),
    ).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Search saved sites" }).clear();

    await page.locator('input[type="file"]').setInputFiles({
      name: "settings.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          schemaVersion: 3,
          global: { enabled: true, defaultMode: "dark" },
          sites: {
            "imported.example": { enabled: true, mode: "light" },
          },
        }),
      ),
    });
    await expect(page.getByText("Settings imported.")).toBeVisible();
    await expect(
      page.locator(".site-row__hostname", { hasText: "imported.example" }),
    ).toBeVisible();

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
      global: { enabled: true, defaultMode: "off" },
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
    test.setTimeout(120000);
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
    await page.evaluate(() => performance.mark("webpage-bulb-deep-start"));
    await waitForDeepAnalysis(await getActiveTabId());
    const deepAnalysis = await page.evaluate(() => {
      const start =
        performance.getEntriesByName("webpage-bulb-deep-start")[0]?.startTime ??
        performance.now();
      return {
        durationMs: performance.now() - start,
        longTasks: performance
          .getEntriesByType("longtask")
          .filter((entry) => entry.startTime >= start)
          .map((entry) => entry.duration),
      };
    });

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
        deepAnalysis5000ElementsMs: deepAnalysis.durationMs,
        deepAnalysisLongTasksOver50Ms: deepAnalysis.longTasks,
        styleRecalculation: {
          withThemeMs: withThemeMs.duration,
          withoutThemeMs: withoutThemeMs.duration,
          checksum: withThemeMs.checksum + withoutThemeMs.checksum,
        },
        popupHeapBytes,
      }),
    );
    expect(Number.isFinite(timings[0])).toBe(true);
    expect(deepAnalysis.durationMs).toBeGreaterThanOrEqual(0);
    expect(deepAnalysis.longTasks).toEqual([]);
    expect(withThemeMs.checksum + withoutThemeMs.checksum).toBeGreaterThan(0);
    expect((popupHeapBytes ?? 0) > 0).toBe(true);
  });
});
