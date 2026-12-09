import type { ThemeConfig } from "@shared/types";

interface YoutubePalette {
  base: string;
  raised: string;
  menu: string;
  secondary: string;
  primary: string;
  disabled: string;
  overlay: string;
  divider: string;
  action: string;
}

const PALETTES: Record<"dark" | "light" | "sepia", YoutubePalette> = {
  dark: {
    base: "#0f0f0f",
    raised: "#212121",
    menu: "#282828",
    secondary: "#aaaaaa",
    primary: "#f1f1f1",
    disabled: "#717171",
    overlay: "rgba(255, 255, 255, 0.1)",
    divider: "rgba(255, 255, 255, 0.12)",
    action: "#3ea6ff",
  },
  light: {
    base: "#ffffff",
    raised: "#f2f2f2",
    menu: "#ffffff",
    secondary: "#606060",
    primary: "#0f0f0f",
    disabled: "#909090",
    overlay: "rgba(0, 0, 0, 0.08)",
    divider: "rgba(0, 0, 0, 0.1)",
    action: "#065fd4",
  },
  sepia: {
    base: "#f4ecd8",
    raised: "#e9dec6",
    menu: "#f8f1e2",
    secondary: "#746a57",
    primary: "#352f25",
    disabled: "#8b806b",
    overlay: "rgba(53, 47, 37, 0.08)",
    divider: "rgba(53, 47, 37, 0.16)",
    action: "#6b5b91",
  },
};

const THEMED_HOSTS = [
  "html",
  "ytd-app",
  "ytd-masthead",
  "ytd-guide-renderer",
  "ytd-mini-guide-renderer",
  "ytd-rich-grid-renderer",
  "ytd-watch-flexy",
  "ytd-shorts",
  "ytd-reel-video-renderer",
  "ytd-reel-player-overlay-renderer",
  "yt-searchbox",
  "yt-formatted-string",
  "yt-icon",
  "ytd-popup-container",
  "ytd-menu-popup-renderer",
  "tp-yt-paper-dialog",
  "ytd-comments",
  "ytd-comment-thread-renderer",
];

const SURFACE_HOSTS = [
  "ytd-app",
  "ytd-masthead",
  "ytd-guide-renderer",
  "ytd-mini-guide-renderer",
  "ytd-rich-grid-renderer",
  "ytd-watch-flexy",
  "ytd-shorts",
  "ytd-reel-video-renderer",
  "yt-searchbox",
  "ytd-popup-container",
  "ytd-menu-popup-renderer",
  "tp-yt-paper-dialog",
  "ytd-comments",
];

const ICON_HOSTS = [
  "ytd-masthead",
  "ytd-guide-renderer",
  "ytd-mini-guide-renderer",
  "ytd-watch-flexy",
  "ytd-shorts",
  "ytd-reel-player-overlay-renderer",
  "yt-searchbox",
];

const ICON_SELECTORS = [
  "ytd-masthead yt-icon:not(#logo-icon)",
  "ytd-guide-renderer yt-icon:not(#logo-icon)",
  "ytd-mini-guide-renderer yt-icon:not(#logo-icon)",
  "ytd-watch-flexy yt-icon:not(#logo-icon)",
  "ytd-shorts yt-icon:not(#logo-icon)",
  "ytd-reel-player-overlay-renderer yt-icon:not(#logo-icon)",
  "yt-searchbox yt-icon:not(#logo-icon)",
];

const TEXT_HOSTS = [
  "yt-searchbox",
  "yt-formatted-string",
  "ytd-reel-player-overlay-renderer",
];

const SURFACE_SELECTORS = ["ytd-masthead #background"];

function clampPercentage(value: number, minimum: number, maximum: number) {
  return Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : 100;
}

function tuneHexColor(
  color: string,
  brightness: number,
  contrast: number,
): string {
  if (!/^#[\da-f]{6}$/i.test(color)) {
    return color;
  }

  const channels = color
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16));
  if (!channels) {
    return color;
  }

  const adjusted = channels.map((channel) => {
    const level = channel / 255;
    const brightened = level * (brightness / 100);
    const contrasted = (brightened - 0.5) * (contrast / 100) + 0.5;
    return Math.round(Math.max(0, Math.min(1, contrasted)) * 255);
  });

  return `#${adjusted.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function blendHexColors(first: string, second: string, amount: number): string {
  const firstChannels = first
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16));
  const secondChannels = second
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16));
  if (!firstChannels || !secondChannels) {
    return first;
  }

  const channels = firstChannels.map((channel, index) =>
    Math.round(channel + (secondChannels[index]! - channel) * amount),
  );
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function resolvePalette(
  mode: "dark" | "light" | "sepia",
  warmth: number,
): YoutubePalette {
  if (mode !== "sepia") {
    return PALETTES[mode];
  }

  const amount = clampPercentage(warmth, 0, 100) / 100;
  const light = PALETTES.light;
  const sepia = PALETTES.sepia;
  return {
    base: blendHexColors(light.base, sepia.base, amount),
    raised: blendHexColors(light.raised, sepia.raised, amount),
    menu: blendHexColors(light.menu, sepia.menu, amount),
    secondary: blendHexColors(light.secondary, sepia.secondary, amount),
    primary: blendHexColors(light.primary, sepia.primary, amount),
    disabled: blendHexColors(light.disabled, sepia.disabled, amount),
    overlay: amount === 0 ? light.overlay : sepia.overlay,
    divider: amount === 0 ? light.divider : sepia.divider,
    action: blendHexColors(light.action, sepia.action, amount),
  };
}

function resolveMode(
  mode: ThemeConfig["mode"],
  prefersDark: boolean,
): "dark" | "light" | "sepia" {
  if (mode === "auto") {
    return prefersDark ? "dark" : "light";
  }
  return mode === "sepia" ? "sepia" : mode === "dark" ? "dark" : "light";
}

export function isYouTubeHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube-nocookie.com")
  );
}

export function generateYouTubeCss(
  config: ThemeConfig,
  prefersDark: boolean,
): string {
  if (config.mode === "off") {
    return "";
  }

  const palette = resolvePalette(
    resolveMode(config.mode, prefersDark),
    config.warmth ?? 0,
  );
  const brightness = clampPercentage(config.brightness, 30, 150);
  const contrast = clampPercentage(config.contrast, 50, 150);
  const base = tuneHexColor(
    config.backgroundColor ?? palette.base,
    brightness,
    contrast,
  );
  const primary = tuneHexColor(
    config.textColor ?? palette.primary,
    brightness,
    contrast,
  );
  const raised = tuneHexColor(palette.raised, brightness, contrast);
  const menu = tuneHexColor(palette.menu, brightness, contrast);
  const secondary = tuneHexColor(palette.secondary, brightness, contrast);
  const disabled = tuneHexColor(palette.disabled, brightness, contrast);
  const variables = [
    `--yt-spec-base-background: ${base}`,
    `--yt-spec-general-background-a: ${base}`,
    `--yt-spec-general-background-b: ${raised}`,
    `--yt-spec-general-background-c: ${menu}`,
    `--yt-spec-raised-background: ${raised}`,
    `--yt-spec-menu-background: ${menu}`,
    `--yt-spec-text-primary: ${primary}`,
    `--yt-spec-text-secondary: ${secondary}`,
    `--yt-spec-text-disabled: ${disabled}`,
    `--yt-spec-10-percent-layer: ${palette.overlay}`,
    `--yt-spec-30-percent-layer: ${palette.divider}`,
    `--yt-spec-button-chip-background: ${raised}`,
    `--yt-spec-badge-chip-background: ${raised}`,
    `--yt-spec-call-to-action: ${palette.action}`,
    `--yt-spec-themed-blue: ${palette.action}`,
  ];

  return `${THEMED_HOSTS.join(",\n")} {
  ${variables.join(" !important;\n  ")} !important;
}

${ICON_HOSTS.join(",\n")} {
  --yt-spec-icon-active: ${primary} !important;
  --yt-spec-icon-inactive: ${secondary} !important;
}

${ICON_SELECTORS.join(",\n")} {
  color: ${primary} !important;
}

${TEXT_HOSTS.join(",\n")} {
  color: ${primary} !important;
}

${SURFACE_HOSTS.join(",\n")} {
  background-color: var(--yt-spec-base-background) !important;
}

${SURFACE_SELECTORS.join(",\n")} {
  background-color: ${base} !important;
}`;
}
