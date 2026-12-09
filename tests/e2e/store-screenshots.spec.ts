import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import {
  launchExtension,
  makeSettings,
  writeExtensionState,
  type ExtensionSession,
} from "./extension-session";
import { startFixtureServer, type FixtureServer } from "./fixture-server";
import type { LicenseState } from "../../src/shared/entitlement/license";
import type { SettingsData } from "../../src/shared/types";

test.describe("Chrome Web Store fixture screenshots", () => {
  let fixtureServer: FixtureServer;
  let session: ExtensionSession;
  let context: BrowserContext;
  let page: Page;
  let host: string;

  test.beforeAll(async () => {
    fixtureServer = await startFixtureServer();
    session = await launchExtension();
    context = session.context;
    host = new URL(fixtureServer.origin).hostname;
    page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test.afterAll(async () => {
    await context?.close();
    await fixtureServer?.close();
  });

  test("generates dark, light, and preset screenshots at 1280 by 800", async () => {
    const outputDirectory = resolve(process.cwd(), "docs/store/screenshots");
    await mkdir(outputDirectory, { recursive: true });

    await writeExtensionState(context, settingsFor("dark"));
    await page.goto(`${fixtureServer.origin}/light`);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await page.screenshot({
      path: join(outputDirectory, "dark-mode.png"),
      fullPage: false,
    });

    await writeExtensionState(context, settingsFor("light"));
    await page.goto(`${fixtureServer.origin}/dark`);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await page.screenshot({
      path: join(outputDirectory, "light-mode.png"),
      fullPage: false,
    });

    const proLicense: LicenseState = {
      plan: "pro",
      key: "WEBPAGE-BULB-PRO",
      validatedAt: Date.now(),
    };
    await writeExtensionState(
      context,
      settingsFor("sepia", {
        presetId: "sepia-paper",
        brightness: 100,
        contrast: 96,
        warmth: 34,
      }),
      proLicense,
    );
    await page.goto(`${fixtureServer.origin}/light`);
    await expect
      .poll(() =>
        page
          .locator("#uwac-filter-theme")
          .evaluate((element) => element.textContent ?? ""),
      )
      .toContain("--wb-analysis-background:");
    await expect(page.locator("#uwac-filter-theme")).not.toContainText(
      "filter:",
    );
    const options = await context.newPage();
    await options.goto(
      `chrome-extension://${session.extensionId}/options/index.html`,
    );
    await options.getByRole("button", { name: `Allow CSS on ${host}` }).click();
    await expect(
      options.getByText(`Site access granted for ${host}.`),
    ).toBeVisible();
    await options.close();
    await page.screenshot({
      path: join(outputDirectory, "sepia-preset.png"),
      fullPage: false,
    });

    for (const file of [
      "dark-mode.png",
      "light-mode.png",
      "sepia-preset.png",
    ]) {
      const image = await import("node:fs/promises").then(({ readFile }) =>
        readFile(join(outputDirectory, file)),
      );
      expect(image.toString("hex", 0, 8)).toBe("89504e470d0a1a0a");
      expect(image.readUInt32BE(16)).toBe(1280);
      expect(image.readUInt32BE(20)).toBe(800);
    }
  });

  function settingsFor(
    mode: SettingsData["global"]["defaultMode"],
    site: SettingsData["sites"][string] = {},
  ): SettingsData {
    return makeSettings(host, mode, site);
  }
});
