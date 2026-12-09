import { describe, expect, it } from "vitest";
import type { ThemeConfig } from "@shared/types";
import { generateYouTubeCss, isYouTubeHost } from "./youtube";

function config(
  mode: ThemeConfig["mode"],
  overrides: Partial<ThemeConfig> = {},
): ThemeConfig {
  return {
    mode,
    brightness: 100,
    contrast: 100,
    ...overrides,
  };
}

describe("YouTube compatibility", () => {
  it("matches YouTube domains without matching lookalike domains", () => {
    expect(isYouTubeHost("youtube.com")).toBe(true);
    expect(isYouTubeHost("www.youtube.com")).toBe(true);
    expect(isYouTubeHost("music.youtube.com")).toBe(true);
    expect(isYouTubeHost("youtube-nocookie.com")).toBe(true);
    expect(isYouTubeHost("youtube.com.example.org")).toBe(false);
  });

  it("styles YouTube interface hosts without applying document or media filters", () => {
    const css = generateYouTubeCss(config("dark"), false);

    expect(css).toContain("ytd-app");
    expect(css).toContain("ytd-masthead");
    expect(css).toContain("ytd-guide-renderer");
    expect(css).toContain("ytd-mini-guide-renderer");
    expect(css).toContain("ytd-rich-grid-renderer");
    expect(css).toContain("ytd-watch-flexy");
    expect(css).toContain("ytd-shorts");
    expect(css).toContain("ytd-reel-video-renderer");
    expect(css).toContain("ytd-reel-player-overlay-renderer");
    expect(css).toContain("yt-searchbox");
    expect(css).toContain("yt-formatted-string");
    expect(css).toContain("yt-icon");
    expect(css).toContain("--yt-spec-base-background: #0f0f0f");
    expect(css).toContain("--yt-spec-text-primary: #f1f1f1");
    expect(css).toContain("ytd-masthead #background");
    expect(css).toContain("yt-icon:not(#logo-icon)");
    expect(css).not.toContain("#logo-icon {");
    expect(css).not.toContain("filter:");
    expect(css).not.toMatch(/^\s*(img|video|canvas|svg)\s*[{,]/m);
    expect(css).not.toContain("--yt-spec-static-brand-red");
  });

  it("resolves light, dark, auto, and sepia palettes without embedding theme-state changes", () => {
    const lightCss = generateYouTubeCss(config("light"), true);
    const autoDarkCss = generateYouTubeCss(config("auto"), true);
    const autoLightCss = generateYouTubeCss(config("auto"), false);
    const sepiaCss = generateYouTubeCss(
      config("sepia", { warmth: 100 }),
      false,
    );
    const noWarmthCss = generateYouTubeCss(
      config("sepia", { warmth: 0 }),
      false,
    );

    expect(lightCss).toContain("--yt-spec-base-background: #ffffff");
    expect(autoDarkCss).toContain("--yt-spec-base-background: #0f0f0f");
    expect(autoLightCss).toContain("--yt-spec-base-background: #ffffff");
    expect(sepiaCss).toContain("--yt-spec-base-background: #f4ecd8");
    expect(noWarmthCss).toContain("--yt-spec-base-background: #ffffff");
    expect(lightCss).not.toContain("html[dark]");
    expect(lightCss).not.toContain("removeAttribute");
  });

  it("honors configured brightness, contrast, and custom colors in the UI palette", () => {
    const baseline = generateYouTubeCss(config("dark"), false);
    const adjusted = generateYouTubeCss(
      config("dark", {
        brightness: 120,
        contrast: 110,
        backgroundColor: "#202020",
        textColor: "#eeeeee",
      }),
      false,
    );

    expect(adjusted).not.toBe(baseline);
    expect(adjusted).toContain("--yt-spec-base-background: #1d1d1d");
    expect(adjusted).toContain("--yt-spec-text-primary:");
    expect(generateYouTubeCss(config("off"), false)).toBe("");
  });
});
