import { CURRENT_SCHEMA_VERSION, STORAGE_KEYS } from "./constants";
import type {
  AppearanceMode,
  GlobalSettings,
  SettingsData,
  SiteSettings,
  ThemeConfig,
} from "./types";
import { canUse, type Plan } from "./entitlement/features";
import { sanitizeCustomCss } from "./entitlement/custom-css";
import { getThemePreset } from "./entitlement/presets";

const MODES: readonly AppearanceMode[] = [
  "dark",
  "light",
  "auto",
  "off",
  "sepia",
];
const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  enabled: true,
  defaultMode: "off",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAppearanceMode(value: unknown): value is AppearanceMode {
  return typeof value === "string" && MODES.includes(value as AppearanceMode);
}

function sanitizeGlobal(value: unknown): GlobalSettings {
  if (!isRecord(value)) {
    return { ...DEFAULT_GLOBAL_SETTINGS };
  }

  return {
    enabled:
      typeof value.enabled === "boolean"
        ? value.enabled
        : DEFAULT_GLOBAL_SETTINGS.enabled,
    defaultMode: isAppearanceMode(value.defaultMode)
      ? value.defaultMode
      : DEFAULT_GLOBAL_SETTINGS.defaultMode,
  };
}

function clampPercentage(
  value: unknown,
  minimum: number,
  maximum: number,
): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.min(maximum, Math.max(minimum, value));
}

function sanitizeSite(value: unknown): SiteSettings | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const site: SiteSettings = {};
  if (typeof value.enabled === "boolean") {
    site.enabled = value.enabled;
  }
  if (isAppearanceMode(value.mode)) {
    site.mode = value.mode;
  }

  const brightness = clampPercentage(value.brightness, 30, 150);
  if (brightness !== undefined) {
    site.brightness = brightness;
  }

  const contrast = clampPercentage(value.contrast, 50, 150);
  if (contrast !== undefined) {
    site.contrast = contrast;
  }

  const warmth = clampPercentage(value.warmth, 0, 100);
  if (warmth !== undefined) {
    site.warmth = warmth;
  }

  if (
    typeof value.presetId === "string" &&
    getThemePreset(value.presetId) !== undefined
  ) {
    site.presetId = value.presetId;
  }

  if (
    typeof value.backgroundColor === "string" &&
    isHexColor(value.backgroundColor)
  ) {
    site.backgroundColor = value.backgroundColor.toLowerCase();
  }

  if (typeof value.textColor === "string" && isHexColor(value.textColor)) {
    site.textColor = value.textColor.toLowerCase();
  }

  const customCss = sanitizeCustomCss(value.customCss);
  if (customCss !== undefined) {
    site.customCss = customCss;
  }

  if (typeof value.customCssEnabled === "boolean") {
    site.customCssEnabled = value.customCssEnabled;
  }

  return site;
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function normalizeHostname(value: string): string | undefined {
  const hostname = value.trim().toLowerCase();
  if (
    hostname.length === 0 ||
    hostname.length > 253 ||
    !/^[a-z0-9.[\]:-]+$/.test(hostname)
  ) {
    return undefined;
  }
  return hostname;
}

function sanitizeSites(value: unknown): Record<string, SiteSettings> {
  if (!isRecord(value)) {
    return {};
  }

  const sites: Record<string, SiteSettings> = {};
  for (const [rawHostname, rawSite] of Object.entries(value)) {
    const hostname = normalizeHostname(rawHostname);
    const site = sanitizeSite(rawSite);
    if (hostname && site) {
      sites[hostname] = site;
    }
  }
  return sites;
}

function sanitizeVersionTwo(
  value: Record<string, unknown>,
  migrateAutoDefault: boolean,
): SettingsData {
  const global = sanitizeGlobal(value.global);
  const preserveAutoSiteOverrides =
    migrateAutoDefault && global.defaultMode === "auto";
  if (preserveAutoSiteOverrides) {
    global.defaultMode = "off";
  }
  const sites = sanitizeSites(value.sites);
  if (preserveAutoSiteOverrides) {
    for (const site of Object.values(sites)) {
      if (site.enabled !== false && site.mode === undefined) {
        site.mode = "auto";
      }
    }
  }
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    global,
    sites,
  };
}

export function createDefaultSettings(): SettingsData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    global: { ...DEFAULT_GLOBAL_SETTINGS },
    sites: {},
  };
}

export function migrateSettings(value: unknown): SettingsData {
  if (!isRecord(value)) {
    return createDefaultSettings();
  }

  switch (value.schemaVersion) {
    case 1:
      return sanitizeVersionTwo(value, true);
    case 2:
      return sanitizeVersionTwo(value, true);
    case CURRENT_SCHEMA_VERSION:
      return sanitizeVersionTwo(value, false);
    default:
      return createDefaultSettings();
  }
}

export function sanitizeSettings(value: unknown): SettingsData {
  return migrateSettings(value);
}

export function parseImportedSettings(value: string): SettingsData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error("Settings file is not valid JSON.");
  }

  if (
    !isRecord(parsed) ||
    parsed.schemaVersion !== CURRENT_SCHEMA_VERSION ||
    !isRecord(parsed.global) ||
    !isRecord(parsed.sites)
  ) {
    throw new Error("Settings file has an unsupported or invalid structure.");
  }

  return sanitizeSettings(parsed);
}

export function resolveSettings(
  settings: SettingsData,
  hostname: string,
  plan: Plan = "free",
): ThemeConfig {
  const site = settings.sites[hostname.trim().toLowerCase()];
  const enabled = settings.global.enabled && site?.enabled !== false;
  const preset = canUse("themePresets", plan)
    ? getThemePreset(site?.presetId)
    : undefined;
  const globalMode = settings.global.defaultMode;
  const baseMode = preset?.config.mode ?? globalMode;
  const requestedMode = site?.mode ?? baseMode;
  const mode =
    enabled && (requestedMode !== "sepia" || canUse("sepiaMode", plan))
      ? requestedMode
      : enabled
        ? globalMode === "sepia"
          ? "auto"
          : globalMode
        : "off";
  const rawBrightness = site?.brightness ?? preset?.config.brightness ?? 100;
  const rawContrast = site?.contrast ?? preset?.config.contrast ?? 100;
  const canUseExtendedRanges = canUse("extendedRanges", plan);

  return {
    mode,
    brightness: canUseExtendedRanges
      ? Math.min(150, Math.max(30, rawBrightness))
      : Math.min(120, Math.max(60, rawBrightness)),
    contrast: canUseExtendedRanges
      ? Math.min(150, Math.max(50, rawContrast))
      : Math.min(130, Math.max(80, rawContrast)),
    warmth: canUse("sepiaMode", plan)
      ? (site?.warmth ?? preset?.config.warmth ?? 0)
      : 0,
    backgroundColor: canUse("customColors", plan)
      ? (site?.backgroundColor ?? preset?.config.backgroundColor)
      : undefined,
    textColor: canUse("customColors", plan)
      ? (site?.textColor ?? preset?.config.textColor)
      : undefined,
  };
}

function storageError(operation: string, cause: unknown): Error {
  const detail = cause instanceof Error ? `: ${cause.message}` : "";
  return new Error(`Failed to ${operation} extension settings${detail}`, {
    cause,
  });
}

export async function readSettings(): Promise<SettingsData> {
  try {
    const values = await chrome.storage.local.get(STORAGE_KEYS.settings);
    const stored: unknown = values[STORAGE_KEYS.settings];
    const settings = sanitizeSettings(stored);
    if (
      isRecord(stored) &&
      (stored.schemaVersion === 1 || stored.schemaVersion === 2)
    ) {
      await chrome.storage.local.set({ [STORAGE_KEYS.settings]: settings });
    }
    return settings;
  } catch (error) {
    throw storageError("read", error);
  }
}

export async function writeSettings(settings: SettingsData): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.settings]: sanitizeSettings(settings),
    });
  } catch (error) {
    throw storageError("write", error);
  }
}

export async function initializeSettingsIfMissing(): Promise<void> {
  try {
    const values = await chrome.storage.local.get(STORAGE_KEYS.settings);
    const stored: unknown = values[STORAGE_KEYS.settings];
    if (stored === undefined) {
      await chrome.storage.local.set({
        [STORAGE_KEYS.settings]: createDefaultSettings(),
      });
    }
  } catch (error) {
    throw storageError("initialize", error);
  }
}
