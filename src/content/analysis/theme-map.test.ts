import { describe, expect, it } from "vitest";
import type { ThemeConfig } from "@shared/types";
import { contrastRatio, parseCssColor } from "./color-utils";
import { generateAdaptiveThemeCss, generateThemeMap } from "./theme-map";
import { PAGE_ROLE_ATTRIBUTE, type PageAnalysisSummary } from "./types";

const summary: PageAnalysisSummary = {
  status: "ready",
  runMode: "quick",
  progress: 100,
  inspected: 80,
  categoryCounts: {
    "main-background": 1,
    "secondary-background": 2,
    surface: 4,
    elevated: 1,
    "primary-text": 12,
    "secondary-text": 3,
    heading: 2,
    link: 4,
    button: 2,
    input: 1,
    border: 6,
    icon: 3,
    image: 2,
    video: 1,
    logo: 1,
    divider: 2,
    accent: 1,
    decorative: 2,
    unknown: 0,
  },
  metrics: {
    typographySamples: 18,
    uniqueFontFamilies: 2,
    headingLevels: 2,
    adjustedOpacityText: 1,
    gradientBackgrounds: 2,
    formControls: 1,
    customControlAppearances: 0,
    styledBorders: 6,
    svgSamples: 3,
    svgFillSamples: 3,
    svgStrokeSamples: 1,
    openShadowRoots: 1,
    pseudoElements: 0,
    shadowSamples: 2,
    outlineSamples: 0,
    customPropertySamples: 0,
    contrastFailures: 1,
  },
  confidence: 90,
  durationMs: 4,
  adaptive: false,
  sampledBackground: "rgb(248, 248, 248)",
  sampledSurface: "rgb(255, 255, 255)",
  sampledLink: "rgb(20, 40, 130)",
  sampledAccent: "rgb(23, 105, 210)",
  diagnostics: [],
};

function config(mode: ThemeConfig["mode"]): ThemeConfig {
  return { mode, brightness: 100, contrast: 100 };
}

describe("adaptive theme map", () => {
  it("resolves selected and automatic modes from local page samples", () => {
    const dark = generateThemeMap(summary, config("dark"), false);
    const light = generateThemeMap(summary, config("light"), true);
    const autoDark = generateThemeMap(summary, config("auto"), true);
    const autoLight = generateThemeMap(summary, config("auto"), false);

    expect(dark.mode).toBe("dark");
    expect(dark.background).not.toBe(light.background);
    expect(light.mode).toBe("light");
    expect(autoDark.mode).toBe("dark");
    expect(autoLight.mode).toBe("light");
    expect(dark.link).not.toBe("#a78bfa");
  });

  it("preserves media and branding by emitting category-only rules without filters", () => {
    const theme = generateThemeMap(summary, config("dark"), false);
    const css = generateAdaptiveThemeCss(theme);

    expect(css).toContain(`[${PAGE_ROLE_ATTRIBUTE}~="main-background"]`);
    expect(css).toContain(`[${PAGE_ROLE_ATTRIBUTE}~="input"]`);
    expect(css).not.toMatch(/(?:img|video|canvas|svg)\s*\{/i);
    expect(css).not.toContain("filter:");
    expect(css).not.toContain(`[${PAGE_ROLE_ATTRIBUTE}~="logo"]`);
    expect(css).not.toContain(`[${PAGE_ROLE_ATTRIBUTE}~="image"]`);
    expect(css).toMatch(
      new RegExp(
        `\\[${PAGE_ROLE_ATTRIBUTE}~="button"\\]\\[${PAGE_ROLE_ATTRIBUTE}~="accent"\\][^\\{]*\\{[^}]*background-color`,
      ),
    );
    expect(
      contrastRatio(
        parseCssColor(theme.accentText)!,
        parseCssColor(theme.accent)!,
      ),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("respects brightness, contrast, warmth, and Pro custom colors", () => {
    const baseline = generateThemeMap(summary, config("dark"), false);
    const adjusted = generateThemeMap(
      summary,
      {
        ...config("sepia"),
        brightness: 120,
        contrast: 120,
        warmth: 40,
        backgroundColor: "#e1d8c8",
        textColor: "#27231d",
      },
      false,
    );

    expect(adjusted.mode).toBe("sepia");
    expect(adjusted.background).not.toBe(baseline.background);
    expect(adjusted.primaryText).not.toBe(baseline.primaryText);
  });

  it("maintains readable text and link contrast across the generated surface hierarchy", () => {
    const theme = generateThemeMap(summary, config("dark"), false);
    const foreground = parseCssColor(theme.primaryText)!;
    const secondary = parseCssColor(theme.secondaryText)!;
    const link = parseCssColor(theme.link)!;
    const surfaces = [
      theme.background,
      theme.secondaryBackground,
      theme.surface,
      theme.elevatedSurface,
      theme.inputBackground,
    ].map((color) => parseCssColor(color)!);

    for (const surface of surfaces) {
      expect(contrastRatio(foreground, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(secondary, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(link, surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(theme.background).not.toBe("#000000");
    expect(theme.primaryText).not.toBe("#ffffff");
  });
});
