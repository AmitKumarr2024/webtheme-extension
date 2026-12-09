export type AppearanceMode = "dark" | "light" | "auto" | "off";

export interface GlobalSettings {
  enabled: boolean;
  defaultMode: AppearanceMode;
}

export interface SiteSettings {
  enabled?: boolean;
  mode?: AppearanceMode;
  brightness?: number;
  contrast?: number;
}

export interface SettingsData {
  schemaVersion: 1;
  global: GlobalSettings;
  sites: Record<string, SiteSettings>;
}

export interface ThemeConfig {
  mode: AppearanceMode;
  brightness: number;
  contrast: number;
}
