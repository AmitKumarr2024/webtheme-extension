import { STORAGE_KEYS } from "@shared/constants";
import { buildProSiteCss, readLicenseState } from "@shared/entitlement";
import {
  initializeSettingsIfMissing,
  readSettings,
  resolveSettings,
  writeSettings,
} from "@shared/storage";

const injectedCssByTab = new Map<number, string>();
const tabQueues = new Map<number, Promise<void>>();

function sessionCssKey(tabId: number): string {
  return `proCss:${tabId}`;
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    void initializeSettingsIfMissing().catch(() => undefined);
  }
});

async function toggleSiteTheme(
  tab: chrome.tabs.Tab | undefined,
): Promise<void> {
  if (!tab?.url) {
    return;
  }

  let pageUrl: URL;
  try {
    pageUrl = new URL(tab.url);
  } catch {
    return;
  }

  if (pageUrl.protocol !== "http:" && pageUrl.protocol !== "https:") {
    return;
  }

  const settings = await readSettings();
  const license = await readLicenseState();
  const current = resolveSettings(settings, pageUrl.hostname, license.plan);
  settings.sites[pageUrl.hostname] = {
    ...settings.sites[pageUrl.hostname],
    enabled: true,
    mode: current.mode === "dark" ? "off" : "dark",
  };
  await writeSettings(settings);
}

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-site-theme") {
    void toggleSiteTheme(tab).catch(() => undefined);
  }
});

function isWebUrl(url: string | undefined): url is string {
  return (
    url?.startsWith("http://") === true || url?.startsWith("https://") === true
  );
}

async function updateTabProCss(tabId: number, url?: string): Promise<void> {
  let previous = injectedCssByTab.get(tabId);
  if (!previous) {
    try {
      const stored = await chrome.storage.session.get(sessionCssKey(tabId));
      const candidate: unknown = stored[sessionCssKey(tabId)];
      previous = typeof candidate === "string" ? candidate : undefined;
    } catch {
      previous = undefined;
    }
  }
  if (previous) {
    try {
      await chrome.scripting.removeCSS({
        target: { tabId },
        css: previous,
        origin: "USER",
      });
    } catch {
      // The document may have navigated or the tab may no longer be eligible.
    }
    injectedCssByTab.delete(tabId);
    await chrome.storage.session
      .remove(sessionCssKey(tabId))
      .catch(() => undefined);
  }

  if (!isWebUrl(url)) {
    return;
  }

  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return;
  }

  const [settings, license] = await Promise.all([
    readSettings(),
    readLicenseState(),
  ]);
  const css = buildProSiteCss(settings, hostname, license.plan);
  if (!css) {
    return;
  }

  try {
    await chrome.scripting.insertCSS({
      target: { tabId },
      css,
      origin: "USER",
    });
    injectedCssByTab.set(tabId, css);
    await chrome.storage.session
      .set({ [sessionCssKey(tabId)]: css })
      .catch(() => undefined);
  } catch {
    // Some protected or discarded tabs cannot receive extension CSS.
  }
}

function enqueueTabUpdate(tabId: number, url?: string): void {
  const previous = tabQueues.get(tabId) ?? Promise.resolve();
  const update = previous
    .catch(() => undefined)
    .then(() => updateTabProCss(tabId, url))
    .finally(() => {
      if (tabQueues.get(tabId) === update) {
        tabQueues.delete(tabId);
      }
    });
  tabQueues.set(tabId, update);
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading") {
    injectedCssByTab.delete(tabId);
    void chrome.storage.session
      .remove(sessionCssKey(tabId))
      .catch(() => undefined);
    return;
  }
  if (changeInfo.status === "complete") {
    enqueueTabUpdate(tabId, tab.url);
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void chrome.tabs
    .get(tabId)
    .then((tab) => enqueueTabUpdate(tabId, tab.url))
    .catch(() => undefined);
});

void chrome.tabs
  .query({ url: ["http://*/*", "https://*/*"] })
  .then((tabs) => {
    for (const tab of tabs) {
      if (typeof tab.id === "number") {
        enqueueTabUpdate(tab.id, tab.url);
      }
    }
  })
  .catch(() => undefined);

chrome.tabs.onRemoved.addListener((tabId) => {
  injectedCssByTab.delete(tabId);
  tabQueues.delete(tabId);
  void chrome.storage.session
    .remove(sessionCssKey(tabId))
    .catch(() => undefined);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName !== "local" ||
    (!changes[STORAGE_KEYS.settings] && !changes[STORAGE_KEYS.license])
  ) {
    return;
  }

  void chrome.tabs
    .query({ url: ["http://*/*", "https://*/*"] })
    .then((tabs) => {
      for (const tab of tabs) {
        if (typeof tab.id === "number") {
          enqueueTabUpdate(tab.id, tab.url);
        }
      }
    })
    .catch(() => undefined);
});
