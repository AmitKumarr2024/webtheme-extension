import { canUse, type Plan } from "./features";
import { sanitizeCustomCss } from "./custom-css";
import { getThemePreset } from "./presets";
import type { SettingsData } from "@shared/types";

export function buildProSiteCss(
  settings: SettingsData,
  hostname: string,
  plan: Plan,
): string {
  if (!canUse("customCss", plan) && !canUse("customColors", plan)) {
    return "";
  }

  const site = settings.sites[hostname.toLowerCase()];
  if (!site || !settings.global.enabled || site.enabled === false) {
    return "";
  }

  const declarations: string[] = [];
  const preset = canUse("themePresets", plan)
    ? getThemePreset(site.presetId)
    : undefined;
  if (canUse("customColors", plan)) {
    const backgroundColor =
      site.backgroundColor ?? preset?.config.backgroundColor;
    const textColor = site.textColor ?? preset?.config.textColor;
    if (backgroundColor) {
      declarations.push(`background-color: ${backgroundColor} !important;`);
    }
    if (textColor) {
      declarations.push(`color: ${textColor} !important;`);
    }
  }

  const colorCss =
    declarations.length > 0 ? `html, body { ${declarations.join(" ")} }` : "";
  const userCss =
    canUse("customCss", plan) && site.customCssEnabled !== false
      ? (sanitizeCustomCss(site.customCss) ?? "")
      : "";

  return [colorCss, userCss].filter(Boolean).join("\n");
}
