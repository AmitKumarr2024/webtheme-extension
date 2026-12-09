import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const freeOnlyRemovedMessages = [
  "allowSiteStyleAccess",
  "activateLicense",
  "backgroundColor",
  "comingSoonNote",
  "cssBestEffortNote",
  "customColors",
  "customCss",
  "customCssDescription",
  "customCssEnabled",
  "customCssInvalid",
  "customCssSaved",
  "customCssSize",
  "deactivateLicense",
  "devPlanSwitch",
  "devPlanSwitchHint",
  "extendedRangeBenefit",
  "freePlan",
  "freePlanSummary",
  "licenseActivated",
  "licenseActivationUnavailable",
  "licenseDeactivated",
  "licenseInvalid",
  "licenseKey",
  "licenseKeyHint",
  "licenseKeyPlaceholder",
  "licenseKeyRequired",
  "modeSepiaDescription",
  "modeSepiaPro",
  "plan",
  "presetHighContrast",
  "presetHighContrastDescription",
  "presetMidnight",
  "presetMidnightDescription",
  "presetNightReader",
  "presetNightReaderDescription",
  "presetNone",
  "presetSepiaPaper",
  "presetSepiaPaperDescription",
  "presetSoftDark",
  "presetSoftDarkDescription",
  "proBenefit",
  "proComingSoon",
  "proFeatures",
  "proPanelDescription",
  "proPlan",
  "proPlanSummary",
  "resetToPreset",
  "saveCustomCss",
  "selectPreset",
  "setFreePlan",
  "setProPlan",
  "siteStylePermissionDenied",
  "siteStylePermissionFailed",
  "siteStylePermissionGranted",
  "siteStylePermissionHint",
  "siteStylePermissionRequired",
  "textColor",
  "themePreset",
  "upgrade",
  "upgradeUnavailable",
  "warmth",
  "warmthDescription",
];

export async function configureReleaseOutput(distDirectory, channel) {
  if (channel !== "free" && channel !== "pro") {
    throw new Error(`Unknown release channel: ${channel}`);
  }

  const manifestPath = resolve(distDirectory, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (channel === "free") {
    manifest.permissions = manifest.permissions.filter(
      (permission) => permission !== "scripting",
    );
    delete manifest.optional_host_permissions;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

    const messagesPath = resolve(distDirectory, "_locales/en/messages.json");
    const messages = JSON.parse(await readFile(messagesPath, "utf8"));
    for (const key of freeOnlyRemovedMessages) {
      delete messages[key];
    }
    for (const [key, value] of Object.entries(messages)) {
      if (
        /\bpro\b|WEBPAGE-BULB-PRO/i.test(
          `${key} ${typeof value === "object" && value !== null ? value.message : ""}`,
        )
      ) {
        delete messages[key];
      }
    }
    await writeFile(messagesPath, `${JSON.stringify(messages, null, 2)}\n`);
  }
}
