import { rm } from "node:fs/promises";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import type { LicenseState } from "../../src/shared/entitlement/license";
import {
  getExtensionWorker,
  launchExtension,
  makeSettings,
  writeExtensionState,
  type ExtensionSession,
} from "./extension-session";
import { startFixtureServer, type FixtureServer } from "./fixture-server";

test.describe("Webpage Bulb free-only release", () => {
  let fixtureServer: FixtureServer;
  let session: ExtensionSession;
  let context: BrowserContext;
  let fixtureHost: string;
  let pages: Page[] = [];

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

  test.beforeEach(() => {
    pages = [];
  });

  test.afterEach(async () => {
    await Promise.all(pages.map((page) => page.close()));
    pages = [];
  });

  test("declares only free permissions and omits license and upgrade UI", async () => {
    const worker = await getExtensionWorker(context);
    const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
    expect(manifest.permissions).toEqual(["storage", "activeTab", "commands"]);
    expect(manifest.permissions).not.toContain("scripting");
    expect(manifest).not.toHaveProperty("optional_host_permissions");
    expect(manifest).not.toHaveProperty("host_permissions");

    const options = await context.newPage();
    pages.push(options);
    await options.goto(
      `chrome-extension://${session.extensionId}/options/index.html`,
    );
    await expect(options.getByRole("heading", { name: "About" })).toBeVisible();
    await expect(
      options.getByRole("textbox", { name: /license key/i }),
    ).toHaveCount(0);
    await expect(options.getByRole("button", { name: /upgrade/i })).toHaveCount(
      0,
    );
    await expect(options.locator("body")).not.toContainText(/\bpro\b/i);
  });

  test("ignores imported Pro settings and stored license state", async () => {
    const license: LicenseState = {
      plan: "pro",
      key: "WEBPAGE-BULB-PRO",
      validatedAt: Date.now(),
    };
    const page = await context.newPage();
    pages.push(page);
    await writeExtensionState(
      context,
      makeSettings(fixtureHost, "off", {
        enabled: true,
        mode: "sepia",
        brightness: 30,
        contrast: 50,
        warmth: 90,
        backgroundColor: "#ffff00",
        textColor: "#0000ff",
        customCssEnabled: true,
        customCss: "#csp-target { color: rgb(0, 0, 255) !important; }",
      }),
      license,
    );
    await page.goto(`${fixtureServer.origin}/csp`);

    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await expect(page.locator("#csp-target")).toHaveCSS(
      "color",
      "rgb(20, 20, 20)",
    );
    await expect(page.locator("#csp-target")).not.toHaveCSS(
      "background-color",
      "rgb(255, 255, 0)",
    );
  });
});
