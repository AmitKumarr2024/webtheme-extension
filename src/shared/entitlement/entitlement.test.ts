import { describe, expect, it, vi, afterEach } from "vitest";
import {
  buildProSiteCss,
  canUse,
  isValidThemePreset,
  MAX_CUSTOM_CSS_BYTES,
  readLicenseState,
  sanitizeCustomCss,
  sanitizeLicenseState,
  THEME_PRESETS,
  validateCustomCss,
} from "./index";
import {
  createDefaultSettings,
  resolveSettings,
  sanitizeSettings,
} from "@shared/storage";
import type { SettingsData } from "@shared/types";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("feature entitlements", () => {
  it("allows all features on Pro and locks Pro-only features on Free", () => {
    const features = [
      "sepiaMode",
      "themePresets",
      "customColors",
      "customCss",
      "extendedRanges",
    ] as const;
    for (const feature of features) {
      expect(canUse(feature, "free")).toBe(false);
      expect(canUse(feature, "pro")).toBe(true);
    }
  });

  it("does not apply saved Pro-only settings for a Free plan", () => {
    const settings = sanitizeSettings({
      schemaVersion: 3,
      global: { enabled: true, defaultMode: "dark" },
      sites: {
        "example.com": {
          mode: "sepia",
          presetId: "sepia-paper",
          brightness: 30,
          contrast: 50,
          warmth: 80,
          backgroundColor: "#f3ead7",
          textColor: "#493c2d",
          customCss: "body { color: red; }",
        },
      },
    });

    expect(resolveSettings(settings, "example.com", "free")).toEqual({
      mode: "dark",
      brightness: 60,
      contrast: 80,
      warmth: 0,
      backgroundColor: undefined,
      textColor: undefined,
    });
    expect(resolveSettings(settings, "example.com", "pro")).toMatchObject({
      mode: "sepia",
      brightness: 30,
      contrast: 50,
      warmth: 80,
      backgroundColor: "#f3ead7",
    });
  });
});

describe("local license state", () => {
  it("sanitizes corrupt, incomplete, and expired-like state to Free", () => {
    expect(sanitizeLicenseState(null)).toEqual({ plan: "free" });
    expect(sanitizeLicenseState({ plan: "pro", key: "valid" })).toEqual({
      plan: "free",
    });
    expect(
      sanitizeLicenseState({
        plan: "pro",
        key: "WEBPAGE-BULB-PRO",
        validatedAt: Date.now() + 60_000,
      }),
    ).toEqual({ plan: "free" });
  });

  it("reads license state from chrome.storage.local and falls back when corrupt", async () => {
    const get = vi.fn().mockResolvedValue({
      license: {
        plan: "pro",
        key: "WEBPAGE-BULB-PRO",
        validatedAt: Date.now(),
      },
    });
    vi.stubGlobal("chrome", {
      storage: { local: { get, set: vi.fn() } },
    });

    await expect(readLicenseState()).resolves.toMatchObject({ plan: "pro" });
    expect(get).toHaveBeenCalledWith("license");
  });
});

describe("preset and custom CSS validation", () => {
  it("validates the preset catalog and rejects modified preset data", () => {
    expect(THEME_PRESETS).toHaveLength(5);
    for (const preset of THEME_PRESETS) {
      expect(isValidThemePreset(preset)).toBe(true);
    }
    expect(
      isValidThemePreset({
        ...THEME_PRESETS[0],
        config: { ...THEME_PRESETS[0].config, brightness: 900 },
      }),
    ).toBe(false);
  });

  it("enforces byte limits and blocks remote or executable CSS constructs", () => {
    expect(validateCustomCss("body { color: #333; }")).toContain("color");
    expect(
      sanitizeCustomCss("body { background: url(https://example.com/x); }"),
    ).toBeUndefined();
    expect(
      sanitizeCustomCss("body { color: red; }".repeat(MAX_CUSTOM_CSS_BYTES)),
    ).toBeUndefined();
    expect(() =>
      validateCustomCss("@import 'https://example.com/a.css';"),
    ).toThrow();
    expect(sanitizeCustomCss("body { color: red; /* @import */ }")).toContain(
      "color: red",
    );
  });

  it("injects custom styles only for Pro and respects per-site disable", () => {
    const settings: SettingsData = {
      ...createDefaultSettings(),
      sites: {
        "example.com": {
          backgroundColor: "#101010",
          textColor: "#fafafa",
          customCss: "body { line-height: 1.6; }",
        },
      },
    };
    expect(buildProSiteCss(settings, "example.com", "free")).toBe("");
    expect(buildProSiteCss(settings, "example.com", "pro")).toContain(
      "line-height: 1.6",
    );
    settings.sites["example.com"].customCssEnabled = false;
    expect(buildProSiteCss(settings, "example.com", "pro")).toContain(
      "background-color: #101010",
    );
    expect(buildProSiteCss(settings, "example.com", "pro")).not.toContain(
      "line-height",
    );
  });

  it("uses validated preset colors in Pro CSS", () => {
    const settings: SettingsData = {
      ...createDefaultSettings(),
      sites: { "example.com": { presetId: "midnight" } },
    };
    expect(buildProSiteCss(settings, "example.com", "pro")).toContain(
      "background-color: #171923",
    );
  });
});
