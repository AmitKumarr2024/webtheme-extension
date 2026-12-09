import { vi } from "vitest";
import { createDefaultSettings, sanitizeSettings } from "@shared/storage";
import type { SettingsData } from "@shared/types";

const testMessages: Record<string, string> = {
  appearanceLogo: "Appearance Customizer logo",
  appName: "Appearance",
  browseFile: "Choose a settings file",
  cancel: "Cancel",
  clearAllSites: "Clear all site settings",
  confirm: "Confirm",
  confirmClearSites:
    "Remove every saved site override? Your global settings will stay.",
  confirmResetEverything:
    "Restore all settings to their defaults and remove every site override?",
  extensionName: "Appearance Customizer",
  globalDefaultMode: "Default appearance",
  globalEnable: "Enable appearance customization",
  globalEnableDescription:
    "Apply your global default across sites unless a site is disabled.",
  importDescription:
    "Import a settings JSON file. Values are validated and sanitized before saving.",
  importExport: "Backup and restore",
  importInvalid:
    "That file is invalid. Choose a valid Appearance Customizer settings JSON file.",
  importSuccess: "Settings imported.",
  modeAuto: "Auto",
  modeDark: "Dark",
  modeLight: "Light",
  modeOff: "Off",
  noMatchingSites: "No saved sites match your search.",
  noSavedSites: "No site overrides yet",
  optionsTagline: "Make every site feel like yours.",
  resetDescription:
    "Restore global preferences and remove all saved site overrides.",
  resetEverything: "Reset everything",
  resetNow: "Reset settings",
  savedSites: "Saved sites",
  searchSites: "Search saved sites",
  settingsSaved: "Settings saved.",
  settingsUnavailable: "Settings are temporarily unavailable.",
  settingsWriteFailed: "Couldn’t save your changes. Please try again.",
  unsupportedHint:
    "Open a regular website using http or https to change its appearance.",
  unsupportedMessage:
    "Chrome protects browser pages, the Web Store, new tabs, and some local files from extensions.",
  unsupportedTitle: "This page can’t be customized",
};

type MockChangeListener = (
  changes: Record<string, { oldValue?: unknown; newValue?: unknown }>,
  areaName: string,
) => void;

interface ChromeMockOptions {
  settings?: SettingsData;
  url?: string;
  faviconUrl?: string;
}

export function installChromeMock({
  settings = createDefaultSettings(),
  url = "https://example.com/",
  faviconUrl,
}: ChromeMockOptions = {}) {
  let storedSettings = sanitizeSettings(settings);
  const listeners = new Set<MockChangeListener>();

  const getMessage = (key: string, substitutions?: string | string[]) => {
    const message = testMessages[key] ?? key;
    const values =
      typeof substitutions === "string"
        ? [substitutions]
        : (substitutions ?? []);
    return values.reduce(
      (result, value, index) => result.replaceAll(`$${index + 1}`, value),
      message,
    );
  };

  const set = vi.fn(async (items: Record<string, unknown>) => {
    const next = sanitizeSettings(items.settings);
    const previous = storedSettings;
    storedSettings = next;
    for (const listener of listeners) {
      listener({ settings: { oldValue: previous, newValue: next } }, "local");
    }
  });

  const chromeApi = {
    i18n: { getMessage },
    storage: {
      local: {
        get: vi.fn(async () => ({ settings: storedSettings })),
        set,
        remove: vi.fn(async () => undefined),
      },
      onChanged: {
        addListener: vi.fn((listener: MockChangeListener) => {
          listeners.add(listener);
        }),
        removeListener: vi.fn((listener: MockChangeListener) => {
          listeners.delete(listener);
        }),
      },
    },
    tabs: {
      query: vi.fn(async () => [{ url, favIconUrl: faviconUrl }]),
      create: vi.fn(async () => ({ id: 2 })),
    },
    commands: {
      getAll: vi.fn(async () => [
        { name: "toggle-site-theme", shortcut: "Alt+Shift+D" },
      ]),
    },
    runtime: {
      getURL: (file: string) => `chrome-extension://test/${file}`,
      getManifest: () => ({ version: "0.1.0" }),
      openOptionsPage: vi.fn(async () => undefined),
    },
  };

  vi.stubGlobal("chrome", chromeApi);

  return {
    chrome: chromeApi,
    getSettings: () => storedSettings,
  };
}
