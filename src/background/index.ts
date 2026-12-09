import { STORAGE_KEYS } from "@shared/constants";
import { buildProSiteCss, readLicenseState } from "@shared/entitlement";
import { initializeSettingsIfMissing, readSettings } from "@shared/storage";
import { installThemeStatusController } from "./theme-status";
import { toggleSiteTheme } from "./toggle-site-theme";

installThemeStatusController(chrome);

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    void initializeSettingsIfMissing().catch(() => undefined);
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-site-theme") {
    void toggleSiteTheme(tab).catch(() => undefined);
  }
});

if (!__FREE_RELEASE__) {
  const injectedCssByTab = new Map<number, string>();
  const tabQueues = new Map<number, Promise<void>>();

  function sessionCssKey(tabId: number): string {
    return `proCss:${tabId}`;
  }

  function isWebUrl(url: string | undefined): url is string {
    return (
      url?.startsWith("http://") === true ||
      url?.startsWith("https://") === true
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

  chrome.permissions.onAdded.addListener(({ origins }) => {
    const webOrigins = origins?.filter(
      (origin) => origin.startsWith("http://") || origin.startsWith("https://"),
    );
    if (!webOrigins?.length) {
      return;
    }
    void chrome.tabs
      .query({ url: webOrigins })
      .then((tabs) => {
        for (const tab of tabs) {
          if (typeof tab.id === "number") {
            enqueueTabUpdate(tab.id, tab.url);
          }
        }
      })
      .catch(() => undefined);
  });
}
