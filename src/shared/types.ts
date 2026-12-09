export type AppearanceMode = "dark" | "light" | "auto";

export interface SitePreference {
  mode: AppearanceMode;
}

export interface StorageSchema {
  preferencesBySite: Record<string, SitePreference>;
}
