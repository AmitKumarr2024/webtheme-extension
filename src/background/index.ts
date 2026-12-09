import {
  initializeSettingsIfMissing,
  readSettings,
  resolveSettings,
  writeSettings,
} from "@shared/storage";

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
  const current = resolveSettings(settings, pageUrl.hostname);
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
