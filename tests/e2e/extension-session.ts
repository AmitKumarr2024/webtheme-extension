import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, type BrowserContext, type Worker } from "@playwright/test";
import type { SettingsData } from "../../src/shared/types";
import type { LicenseState } from "../../src/shared/entitlement/license";

export interface ExtensionSession {
  context: BrowserContext;
  extensionId: string;
  userDataDirectory: string;
}

export async function launchExtension(): Promise<ExtensionSession> {
  const userDataDirectory = await mkdtemp(join(tmpdir(), "webpage-bulb-e2e-"));
  const extensionDirectory = resolve(process.cwd(), "dist");
  const context = await chromium.launchPersistentContext(userDataDirectory, {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionDirectory}`,
      `--load-extension=${extensionDirectory}`,
      "--no-first-run",
      "--no-default-browser-check",
    ],
  });

  const worker = await getExtensionWorker(context);
  return {
    context,
    extensionId: new URL(worker.url()).host,
    userDataDirectory,
  };
}

export async function getExtensionWorker(
  context: BrowserContext,
): Promise<Worker> {
  const existing = context
    .serviceWorkers()
    .find((worker) => worker.url().endsWith("/background.js"));
  if (existing) {
    return existing;
  }
  const worker = await context.waitForEvent("serviceworker", (candidate) =>
    candidate.url().endsWith("/background.js"),
  );
  return worker;
}

export async function writeExtensionState(
  context: BrowserContext,
  settings: SettingsData,
  license?: LicenseState,
): Promise<void> {
  const worker = await getExtensionWorker(context);
  await worker.evaluate(
    async ({ nextSettings, nextLicense }) => {
      await chrome.storage.local.clear();
      await chrome.storage.local.set({ settings: nextSettings });
      if (nextLicense) {
        await chrome.storage.local.set({ license: nextLicense });
      }
    },
    {
      nextSettings: settings,
      nextLicense: license ?? null,
    },
  );
}

export async function readExtensionSettings(
  context: BrowserContext,
): Promise<unknown> {
  const worker = await getExtensionWorker(context);
  const value = await worker.evaluate(async () => {
    const stored = await chrome.storage.local.get("settings");
    return stored.settings;
  });
  return value;
}

export function makeSettings(
  hostname: string,
  mode: SettingsData["global"]["defaultMode"],
  site: SettingsData["sites"][string] = {},
): SettingsData {
  return {
    schemaVersion: 2,
    global: { enabled: true, defaultMode: "off" },
    sites: { [hostname]: { enabled: true, mode, ...site } },
  };
}

export function emptySettings(): SettingsData {
  return {
    schemaVersion: 2,
    global: { enabled: true, defaultMode: "auto" },
    sites: {},
  };
}
