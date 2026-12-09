import { readLicenseState } from "@shared/entitlement";
import { readSettings, resolveSettings, writeSettings } from "@shared/storage";

export async function toggleSiteTheme(
  tab: chrome.tabs.Tab | undefined,
): Promise<void> {
  const activeTab = tab?.url
    ? tab
    : (
        await chrome.tabs.query({
          active: true,
          lastFocusedWindow: true,
        })
      )[0];
  if (!activeTab?.url) {
    return;
  }

  let pageUrl: URL;
  try {
    pageUrl = new URL(activeTab.url);
  } catch {
    return;
  }

  if (pageUrl.protocol !== "http:" && pageUrl.protocol !== "https:") {
    return;
  }

  const settings = await readSettings();
  const plan = __FREE_RELEASE__ ? "free" : (await readLicenseState()).plan;
  const current = resolveSettings(settings, pageUrl.hostname, plan);
  settings.sites[pageUrl.hostname] = {
    ...settings.sites[pageUrl.hostname],
    enabled: true,
    mode: current.mode === "dark" ? "off" : "dark",
  };
  await writeSettings(settings);
}
