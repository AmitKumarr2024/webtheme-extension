import type { ThemeConfig } from "@shared/types";
import {
  contrastRatio,
  ensureContrast,
  mixColors as mixLinear,
  parseCssColor,
  toCssColor,
  type Color,
} from "./color-utils";
import {
  PAGE_ROLE_ATTRIBUTE,
  type PageAnalysisSummary,
  type ThemeMap,
} from "./types";

const PRESETS = {
  dark: {
    background: "#111318",
    secondaryBackground: "#181b22",
    surface: "#20232b",
    elevatedSurface: "#272b34",
    primaryText: "#ffffff",
    secondaryText: "#b8bbc5",
    border: "#343842",
    divider: "#2a2e36",
    link: "#a78bfa",
    accent: "#3478f6",
    inputBackground: "#22252d",
    placeholderText: "#9299a6",
  },
  light: {
    background: "#f5f6f8",
    secondaryBackground: "#eff1f4",
    surface: "#ffffff",
    elevatedSurface: "#ffffff",
    primaryText: "#17191e",
    secondaryText: "#555c68",
    border: "#d8dce3",
    divider: "#e5e7eb",
    link: "#5144c8",
    accent: "#2864dc",
    inputBackground: "#ffffff",
    placeholderText: "#737b88",
  },
  sepia: {
    background: "#f4ecd8",
    secondaryBackground: "#eee4ce",
    surface: "#fbf6e9",
    elevatedSurface: "#fffaf0",
    primaryText: "#352f25",
    secondaryText: "#746a57",
    border: "#d9ceb7",
    divider: "#e7dcc5",
    link: "#65548d",
    accent: "#8a5528",
    inputBackground: "#fbf6e9",
    placeholderText: "#817560",
  },
} as const;

function mixColors(first: string, second: string, amount: number): string {
  const a = parseCssColor(first);
  const b = parseCssColor(second);
  return a && b ? toCssColor(mixLinear(a, b, amount)) : first;
}

function contrastOnSurfaces(
  color: Color,
  backgrounds: Color[],
  minimum: number,
): Color {
  return backgrounds.reduce(
    (adjusted, background) => ensureContrast(adjusted, background, minimum),
    color,
  );
}

function isNeutralColor(color: Color): boolean {
  const maximum = Math.max(color.red, color.green, color.blue);
  const minimum = Math.min(color.red, color.green, color.blue);
  return maximum === 0 || (maximum - minimum) / maximum < 0.18;
}

function tuneColor(color: Color, brightness: number, contrast: number): Color {
  const adjust = (channel: number) => {
    const brightened = (channel / 255) * (brightness / 100);
    const contrasted = (brightened - 0.5) * (contrast / 100) + 0.5;
    return Math.max(0, Math.min(1, contrasted)) * 255;
  };
  return {
    red: adjust(color.red),
    green: adjust(color.green),
    blue: adjust(color.blue),
    alpha: color.alpha,
  };
}

function resolveMode(
  config: ThemeConfig,
  prefersDark: boolean,
): ThemeMap["mode"] {
  if (config.mode === "sepia") {
    return "sepia";
  }
  if (config.mode === "auto") {
    return prefersDark ? "dark" : "light";
  }
  return config.mode === "dark" ? "dark" : "light";
}

export function generateThemeMap(
  summary: PageAnalysisSummary,
  config: ThemeConfig,
  prefersDark: boolean,
): ThemeMap {
  const mode = resolveMode(config, prefersDark);
  const warmth = Math.min(100, Math.max(0, config.warmth ?? 100)) / 100;
  const preset = PRESETS[mode];
  const pick = (key: keyof typeof PRESETS.dark): string => {
    const lightColor = parseCssColor(PRESETS.light[key]);
    const sepiaColor = parseCssColor(PRESETS.sepia[key]);
    if (mode === "sepia" && lightColor && sepiaColor) {
      return toCssColor(mixLinear(lightColor, sepiaColor, warmth));
    }
    return preset[key];
  };
  const sampledBackground = parseCssColor(summary.sampledBackground);
  const baseBackground = parseCssColor(config.backgroundColor)
    ? config.backgroundColor!
    : sampledBackground && isNeutralColor(sampledBackground)
      ? mixColors(
          pick("background"),
          toCssColor(sampledBackground),
          mode === "dark" ? 0.06 : 0.035,
        )
      : pick("background");
  const tunedBackground = toCssColor(
    tuneColor(
      parseCssColor(baseBackground)!,
      config.brightness,
      config.contrast,
    ),
  );
  const palette = {
    background: parseCssColor(tunedBackground)!,
    secondary: tuneColor(
      parseCssColor(pick("secondaryBackground"))!,
      config.brightness,
      config.contrast,
    ),
    surface: tuneColor(
      parseCssColor(pick("surface"))!,
      config.brightness,
      config.contrast,
    ),
    elevated: tuneColor(
      parseCssColor(pick("elevatedSurface"))!,
      config.brightness,
      config.contrast,
    ),
    input: tuneColor(
      parseCssColor(pick("inputBackground"))!,
      config.brightness,
      config.contrast,
    ),
  };
  const targetSurfaces = Object.values(palette);
  const primaryText = toCssColor(
    contrastOnSurfaces(
      tuneColor(
        parseCssColor(config.textColor ?? pick("primaryText"))!,
        config.brightness,
        config.contrast,
      ),
      targetSurfaces,
      4.5,
    ),
  );
  const secondaryText = toCssColor(
    contrastOnSurfaces(
      tuneColor(
        parseCssColor(pick("secondaryText"))!,
        config.brightness,
        config.contrast,
      ),
      targetSurfaces,
      4.5,
    ),
  );
  const sampledAccent = parseCssColor(summary.sampledAccent);
  const accent =
    sampledAccent && !isNeutralColor(sampledAccent)
      ? sampledAccent
      : parseCssColor(pick("accent"))!;
  const accentText = toCssColor(
    contrastRatio({ red: 255, green: 255, blue: 255, alpha: 1 }, accent) >=
      contrastRatio({ red: 0, green: 0, blue: 0, alpha: 1 }, accent)
      ? { red: 255, green: 255, blue: 255, alpha: 1 }
      : { red: 0, green: 0, blue: 0, alpha: 1 },
  );
  const sampledLink = parseCssColor(summary.sampledLink);
  const link = contrastOnSurfaces(
    sampledLink && !isNeutralColor(sampledLink)
      ? sampledLink
      : parseCssColor(pick("link"))!,
    targetSurfaces,
    4.5,
  );
  const placeholderText = contrastOnSurfaces(
    parseCssColor(pick("placeholderText"))!,
    targetSurfaces,
    4.5,
  );
  const border = tuneColor(
    parseCssColor(pick("border"))!,
    config.brightness,
    config.contrast,
  );
  const divider = tuneColor(
    parseCssColor(pick("divider"))!,
    config.brightness,
    config.contrast,
  );

  return {
    mode,
    background: tunedBackground,
    secondaryBackground: toCssColor(palette.secondary),
    surface: toCssColor(palette.surface),
    elevatedSurface: toCssColor(palette.elevated),
    primaryText,
    secondaryText,
    border: toCssColor(border),
    divider: toCssColor(divider),
    link: toCssColor(link),
    accent: toCssColor(accent),
    accentText,
    inputBackground: toCssColor(palette.input),
    placeholderText: toCssColor(placeholderText),
  };
}

export function generateAdaptiveThemeCss(theme: ThemeMap): string {
  const colorScheme = theme.mode === "dark" ? "dark" : "light";
  return `html {
  color-scheme: ${colorScheme} !important;
  --wb-analysis-background: ${theme.background} !important;
  --wb-analysis-secondary-background: ${theme.secondaryBackground} !important;
  --wb-analysis-surface: ${theme.surface} !important;
  --wb-analysis-elevated-surface: ${theme.elevatedSurface} !important;
  --wb-analysis-primary-text: ${theme.primaryText} !important;
  --wb-analysis-secondary-text: ${theme.secondaryText} !important;
  --wb-analysis-border: ${theme.border} !important;
  --wb-analysis-divider: ${theme.divider} !important;
  --wb-analysis-link: ${theme.link} !important;
  --wb-analysis-accent: ${theme.accent} !important;
  --wb-analysis-accent-text: ${theme.accentText} !important;
  --wb-analysis-input: ${theme.inputBackground} !important;
  --wb-analysis-placeholder: ${theme.placeholderText} !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="main-background"] {
  background-color: var(--wb-analysis-background) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="secondary-background"] {
  background-color: var(--wb-analysis-secondary-background) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="surface"] {
  background-color: var(--wb-analysis-surface) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="surface"][${PAGE_ROLE_ATTRIBUTE}~="elevated"] {
  background-color: var(--wb-analysis-elevated-surface) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="primary-text"],
[${PAGE_ROLE_ATTRIBUTE}~="heading"] {
  color: var(--wb-analysis-primary-text) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="secondary-text"] {
  color: var(--wb-analysis-secondary-text) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="link"] {
  color: var(--wb-analysis-link) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="button"]:not([${PAGE_ROLE_ATTRIBUTE}~="accent"]) {
  background-color: var(--wb-analysis-surface) !important;
  border-color: var(--wb-analysis-border) !important;
  color: var(--wb-analysis-primary-text) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="button"][${PAGE_ROLE_ATTRIBUTE}~="accent"][${PAGE_ROLE_ATTRIBUTE}~="accent-text-light"] {
  color: #ffffff !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="button"][${PAGE_ROLE_ATTRIBUTE}~="accent"][${PAGE_ROLE_ATTRIBUTE}~="accent-text-dark"] {
  color: #000000 !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="input"] {
  background-color: var(--wb-analysis-input) !important;
  border-color: var(--wb-analysis-border) !important;
  color: var(--wb-analysis-primary-text) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="input"]::placeholder {
  color: var(--wb-analysis-placeholder) !important;
  opacity: 1 !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="border"]:not([${PAGE_ROLE_ATTRIBUTE}~="accent"]) {
  border-color: var(--wb-analysis-border) !important;
  outline-color: var(--wb-analysis-border) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="divider"] {
  border-color: var(--wb-analysis-divider) !important;
}

[${PAGE_ROLE_ATTRIBUTE}~="icon"]:not([${PAGE_ROLE_ATTRIBUTE}~="accent"]) {
  color: var(--wb-analysis-primary-text) !important;
}`;
}

export function generateConservativeThemeCss(theme: ThemeMap): string {
  const colorScheme = theme.mode === "dark" ? "dark" : "light";
  return `html {
  color-scheme: ${colorScheme} !important;
  background-color: ${theme.background} !important;
}

body {
  background-color: ${theme.background} !important;
}

main,
section,
article,
[role="main"] {
  background-color: ${theme.surface} !important;
}

h1,
h2,
h3,
h4,
h5,
h6,
p,
li,
blockquote {
  color: ${theme.primaryText} !important;
}`;
}
