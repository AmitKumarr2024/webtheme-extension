import type { ThemeConfig } from "@shared/types";

export interface ThemePreset {
  id: string;
  nameKey:
    | "presetMidnight"
    | "presetSoftDark"
    | "presetSepiaPaper"
    | "presetHighContrast"
    | "presetNightReader";
  descriptionKey:
    | "presetMidnightDescription"
    | "presetSoftDarkDescription"
    | "presetSepiaPaperDescription"
    | "presetHighContrastDescription"
    | "presetNightReaderDescription";
  config: ThemeConfig;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "midnight",
    nameKey: "presetMidnight",
    descriptionKey: "presetMidnightDescription",
    config: {
      mode: "dark",
      brightness: 92,
      contrast: 108,
      warmth: 0,
      backgroundColor: "#171923",
      textColor: "#e8eaf2",
    },
  },
  {
    id: "soft-dark",
    nameKey: "presetSoftDark",
    descriptionKey: "presetSoftDarkDescription",
    config: {
      mode: "dark",
      brightness: 100,
      contrast: 100,
      warmth: 4,
      backgroundColor: "#23252b",
      textColor: "#e7e4dc",
    },
  },
  {
    id: "sepia-paper",
    nameKey: "presetSepiaPaper",
    descriptionKey: "presetSepiaPaperDescription",
    config: {
      mode: "sepia",
      brightness: 100,
      contrast: 96,
      warmth: 34,
      backgroundColor: "#f3ead7",
      textColor: "#493c2d",
    },
  },
  {
    id: "high-contrast",
    nameKey: "presetHighContrast",
    descriptionKey: "presetHighContrastDescription",
    config: {
      mode: "dark",
      brightness: 100,
      contrast: 125,
      warmth: 0,
      backgroundColor: "#08090d",
      textColor: "#ffffff",
    },
  },
  {
    id: "night-reader",
    nameKey: "presetNightReader",
    descriptionKey: "presetNightReaderDescription",
    config: {
      mode: "sepia",
      brightness: 86,
      contrast: 100,
      warmth: 48,
      backgroundColor: "#211b18",
      textColor: "#ead9be",
    },
  },
];

export function isValidThemePreset(value: unknown): value is ThemePreset {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== "string") {
    return false;
  }
  const preset = THEME_PRESETS.find((item) => item.id === candidate.id);
  const config =
    typeof candidate.config === "object" && candidate.config !== null
      ? (candidate.config as Record<string, unknown>)
      : undefined;
  return (
    preset !== undefined &&
    candidate.nameKey === preset.nameKey &&
    candidate.descriptionKey === preset.descriptionKey &&
    config?.mode === preset.config.mode &&
    config.brightness === preset.config.brightness &&
    config.contrast === preset.config.contrast &&
    config.warmth === preset.config.warmth &&
    config.backgroundColor === preset.config.backgroundColor &&
    config.textColor === preset.config.textColor
  );
}

export function getThemePreset(
  id: string | undefined,
): ThemePreset | undefined {
  return THEME_PRESETS.find((preset) => preset.id === id);
}
