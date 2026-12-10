export type AppearanceMode = "dark" | "light" | "auto" | "off" | "sepia";

export interface GlobalSettings {
  enabled: boolean;
  defaultMode: AppearanceMode;
}

export interface SiteSettings {
  enabled?: boolean;
  mode?: AppearanceMode;
  brightness?: number;
  contrast?: number;
  warmth?: number;
  presetId?: string;
  backgroundColor?: string;
  textColor?: string;
  customCss?: string;
  customCssEnabled?: boolean;
}

export interface SettingsData {
  schemaVersion: 3;
  global: GlobalSettings;
  sites: Record<string, SiteSettings>;
}

export interface ThemeConfig {
  mode: AppearanceMode;
  brightness: number;
  contrast: number;
  warmth?: number;
  backgroundColor?: string;
  textColor?: string;
}
