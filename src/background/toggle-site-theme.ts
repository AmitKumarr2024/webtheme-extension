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
  const current = resolveSettings(
    settings,
    pageUrl.hostname,
    __FREE_RELEASE__ ? "free" : (await readLicenseState()).plan,
  );
  const enabled = current.mode !== "dark";
  settings.sites[pageUrl.hostname] = {
    ...settings.sites[pageUrl.hostname],
    enabled,
    ...(enabled ? { mode: "dark" } : {}),
  };
  await writeSettings(settings);
}
