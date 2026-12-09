import { CURRENT_SCHEMA_VERSION, STORAGE_KEYS } from "./constants";
import type {
  AppearanceMode,
  GlobalSettings,
  SettingsData,
  SiteSettings,
  ThemeConfig,
} from "./types";

const MODES: readonly AppearanceMode[] = ["dark", "light", "auto", "off"];
const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  enabled: true,
  defaultMode: "auto",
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

  const brightness = clampPercentage(value.brightness, 60, 120);
  if (brightness !== undefined) {
    site.brightness = brightness;
  }

  const contrast = clampPercentage(value.contrast, 80, 130);
  if (contrast !== undefined) {
    site.contrast = contrast;
  }

  return site;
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

function sanitizeVersionOne(value: Record<string, unknown>): SettingsData {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    global: sanitizeGlobal(value.global),
    sites: sanitizeSites(value.sites),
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
      return sanitizeVersionOne(value);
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
): ThemeConfig {
  const site = settings.sites[hostname.trim().toLowerCase()];
  const enabled = settings.global.enabled && site?.enabled !== false;
  const mode = enabled ? (site?.mode ?? settings.global.defaultMode) : "off";

  return {
    mode,
    brightness: site?.brightness ?? 100,
    contrast: site?.contrast ?? 100,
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
    return sanitizeSettings(stored);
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
