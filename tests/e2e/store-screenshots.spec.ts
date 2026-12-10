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
import type { SettingsData } from "../../src/shared/types";

test.describe("Free release fixture screenshots", () => {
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

  test("generates dark and original-color screenshots at 1280 by 800", async () => {
    const outputDirectory = resolve(process.cwd(), "docs/store/screenshots");
    await mkdir(outputDirectory, { recursive: true });

    await writeExtensionState(context, settingsFor("dark"));
    await page.goto(`${fixtureServer.origin}/light`);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(1);
    await page.screenshot({
      path: join(outputDirectory, "dark-mode.png"),
      fullPage: false,
    });

    await writeExtensionState(context, settingsFor("off"));
    await page.goto(`${fixtureServer.origin}/light`);
    await expect(page.locator("#uwac-filter-theme")).toHaveCount(0);
    await page.screenshot({
      path: join(outputDirectory, "original-colors.png"),
      fullPage: false,
    });

    for (const file of ["dark-mode.png", "original-colors.png"]) {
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
