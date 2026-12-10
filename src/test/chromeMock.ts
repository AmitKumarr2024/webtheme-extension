import { vi } from "vitest";
import { createDefaultSettings, sanitizeSettings } from "@shared/storage";
import type { SettingsData } from "@shared/types";
import {
  THEME_STATUS_GET,
  THEME_STATUS_RESPONSE,
  type ThemeStatusState,
} from "@shared/theme-status";

const testMessages: Record<string, string> = {
  appearanceLogo: "Webpage Bulb logo",
  appName: "Webpage Bulb",
  analysisTitle: "Page analysis",
  analysisConnecting: "Connecting to this page…",
  analysisUnavailable:
    "Analysis is unavailable. Reload the website and reopen the popup.",
  analysisIdle: "Run a quick scan to inspect visual elements.",
  analysisQuick: "Quick scan",
  analysisDeep: "Deep analysis",
  analysisAdaptive: "Adapt to page changes",
  analysisPrivacy:
    "Page structure and styles stay in this tab; no page content is sent.",
  analysisDiagnostics: "Why elements changed or stayed the same ($1)",
  analysisActionChanged: "Recolored",
  analysisActionPreserved: "Preserved",
  analysisOriginalBackground: "Original background",
  analysisEffectiveBackground: "Composited background",
  analysisOriginalText: "Original text",
  analysisThemeBackground: "Theme background",
  analysisThemeText: "Theme text",
  analysisProgress: "Page analysis progress",
  darkModeOnThisSite: "Dark mode on this site",
  siteStateOn: "On",
  siteStateOff: "Off",
  themeStatusReloadRequired: "Reload this tab to turn it on",
  reloadTab: "Reload",
  reloadFailed: "Could not reload this tab. Try refreshing it in Chrome.",
  advanced: "Advanced",
  advancedSelectSiteHint:
    "Turn dark mode on for a site first to see its advanced settings.",
  darkModeForSite: "Dark mode on $1",
  fineTune: "Fine-tune",
  alreadyDarkMessage: "This site is already dark",
  followSystemTheme: "Follow system theme",
  followSystemThemeDescription:
    "Use your device’s color preference as the global default.",
  themeMode: "Theme mode",
  followSystemThemeControlledGlobally:
    "Follow System Theme is controlled globally in All settings.",
  allowSiteStyleAccess: "Allow CSS on $1",
  browseFile: "Choose a settings file",
  backgroundColor: "Background color",
  cancel: "Cancel",
  clearAllSites: "Clear all site settings",
  confirm: "Confirm",
  confirmClearSites:
    "Remove every saved site override? Your global settings will stay.",
  confirmResetEverything:
    "Restore all settings to their defaults and remove every site override?",
  extensionName: "Webpage Bulb",
  globalDefaultMode: "Default appearance",
  globalEnable: "Enable appearance customization",
  globalEnableDescription: "Master switch for all site appearance changes.",
  globalDisabledNotice:
    "Appearance changes are paused globally. Turn them on in All settings.",
  modeLabel: "Appearance mode",
  brightness: "Brightness",
  contrast: "Contrast",
  brightnessDescription: "Adjust brightness from 60 to 120 percent.",
  contrastDescription: "Adjust contrast from 80 to 130 percent.",
  valuePercent: "$1%",
  resetAdjustments: "Reset adjustments",
  themeControls: "Site appearance controls",
  currentSite: "Current site",
  siteState: "Current site appearance: $1",
  shortcutTitle: "Quick toggle",
  shortcutNotSet: "Shortcut not assigned",
  shortcutAddressNote:
    "Chrome may block opening this page here; copy its address to open it manually.",
  openShortcutSettings: "Open shortcut settings",
  copyShortcutAddress: "Copy settings address",
  optionsLink: "All settings",
  privacyStatement:
    "Your settings stay on this device. Nothing is sent anywhere.",
  importDescription:
    "Import a settings JSON file. Values are validated and sanitized before saving.",
  importExport: "Backup and restore",
  importInvalid:
    "That file is invalid. Choose a valid Webpage Bulb settings JSON file.",
  importSuccess: "Settings imported.",
  customCss: "Custom CSS",
  modeSepia: "Sepia",
  proFeatures: "Personalize this site",
  proBenefit: "Unlock presets, custom colors and your own site CSS.",
  proComingSoon: "Pro is coming soon",
  upgrade: "Upgrade",
  themePreset: "Theme preset",
  presetNone: "No preset",
  presetMidnight: "Midnight",
  presetSoftDark: "Soft Dark",
  presetSepiaPaper: "Sepia Paper",
  presetHighContrast: "High Contrast",
  presetNightReader: "Night Reader",
  customColors: "Custom colors",
  textColor: "Text color",
  customCssDescription:
    "Add site-specific CSS rules. Kept on this device and never run as script.",
  siteStylePermissionHint:
    "Saving a preset, custom color, or CSS may ask for access to this site so it can apply on future visits. Approval is optional.",
  siteStylePermissionDenied:
    "Site access was not granted. Custom styles remain saved but are not applied.",
  siteStylePermissionRequired:
    "Site access was not granted. This change was not saved.",
  siteStylePermissionFailed:
    "Could not request site access. Try again from this site’s settings.",
  customCssSize: "Up to 12 KB. Remote URLs and imports are not allowed.",
  customCssEnabled: "Enable custom CSS for this site",
  saveCustomCss: "Save CSS",
  warmth: "Warmth",
  warmthDescription: "Adjust warm reading tone from 0 to 100 percent.",
  plan: "Plan",
  freePlan: "Free",
  proPlan: "Pro",
  freePlanSummary: "Thoughtful appearance controls for every site.",
  proPlanSummary: "Your local Pro features are enabled on this device.",
  licenseKey: "License key",
  licenseKeyHint: "License activation is a local demo in this phase.",
  licenseKeyPlaceholder: "Enter a license key",
  activateLicense: "Activate",
  deactivateLicense: "Deactivate",
  licenseActivated: "Pro is active on this device.",
  licenseDeactivated: "This device is now on the Free plan.",
  licenseInvalid: "That demo key is not recognized. Try WEBPAGE-BULB-PRO.",
  licenseActivationUnavailable:
    "Online license activation is not available yet.",
  licenseKeyRequired: "Enter a license key first.",
  devPlanSwitch: "Development plan switch",
  devPlanSwitchHint:
    "This local-only control is available in development builds.",
  setFreePlan: "Use Free plan",
  setProPlan: "Use Pro plan",
  comingSoonNote: "More ways to personalize are coming later.",
  presetMidnightDescription: "Cool, balanced dark surfaces.",
  presetSoftDarkDescription: "A gentle charcoal palette.",
  presetSepiaPaperDescription: "Warm paper tones for reading.",
  presetHighContrastDescription: "Crisp contrast for clear edges.",
  presetNightReaderDescription: "A warm, low-light reading palette.",
  resetToPreset: "Reset to preset",
  customCssSaved: "Custom CSS saved.",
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
  siteStylePermissionGranted: "Site access granted for $1.",
  themeStatusDark: "Dark Mode Active",
  themeStatusLight: "Light Mode Active",
  themeStatusDisabled: "Extension Disabled",
  themeStatusAnalyzing: "Analyzing Website",
  themeStatusUnsupported: "Unsupported Website",
  themeStatusError: "Theme Application Error",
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
  license?: unknown;
  url?: string;
  faviconUrl?: string;
  themeStatus?: ThemeStatusState;
}

export function installChromeMock({
  settings = createDefaultSettings(),
  license,
  url = "https://example.com/",
  faviconUrl,
  themeStatus = "analyzing",
}: ChromeMockOptions = {}) {
  let storedSettings = sanitizeSettings(settings);
  let storedLicense = license;
  const listeners = new Set<MockChangeListener>();
  const runtimeListeners = new Set<(message: unknown) => void>();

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
    const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> =
      {};
    if (Object.hasOwn(items, "settings")) {
      const next = sanitizeSettings(items.settings);
      changes.settings = { oldValue: storedSettings, newValue: next };
      storedSettings = next;
    }
    if (Object.hasOwn(items, "license")) {
      changes.license = { oldValue: storedLicense, newValue: items.license };
      storedLicense = items.license;
    }
    for (const listener of listeners) {
      listener(changes, "local");
    }
  });

  const analysisPort = {
    name: "webpage-bulb-analysis",
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onDisconnect: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    postMessage: vi.fn(),
    disconnect: vi.fn(),
  };

  const chromeApi = {
    i18n: { getMessage },
    storage: {
      local: {
        get: vi.fn(async (key?: string | string[]) => {
          if (key === "license") {
            return { license: storedLicense };
          }
          return { settings: storedSettings };
        }),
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
      query: vi.fn(async () => [{ id: 1, url, favIconUrl: faviconUrl }]),
      create: vi.fn(async () => ({ id: 2 })),
      reload: vi.fn(async () => undefined),
      connect: vi.fn(() => analysisPort),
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
      sendMessage: vi.fn(async (message: unknown) => {
        if (
          typeof message === "object" &&
          message !== null &&
          "type" in message &&
          message.type === THEME_STATUS_GET &&
          "tabId" in message &&
          typeof message.tabId === "number"
        ) {
          return {
            type: THEME_STATUS_RESPONSE,
            tabId: message.tabId,
            status: themeStatus,
          };
        }
        return undefined;
      }),
      onMessage: {
        addListener: vi.fn((listener: (message: unknown) => void) => {
          runtimeListeners.add(listener);
        }),
        removeListener: vi.fn((listener: (message: unknown) => void) => {
          runtimeListeners.delete(listener);
        }),
      },
    },
    permissions: {
      request: vi.fn(async () => true),
    },
  };

  vi.stubGlobal("chrome", chromeApi);

  return {
    chrome: chromeApi,
    analysisPort,
    getSettings: () => storedSettings,
    getLicense: () => storedLicense,
    notifyRuntimeMessage: (message: unknown) => {
      for (const listener of runtimeListeners) {
        listener(message);
      }
    },
  };
}
