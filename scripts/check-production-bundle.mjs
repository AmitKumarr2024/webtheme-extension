import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const channel = process.argv[2] ?? process.env.VITE_RELEASE_CHANNEL ?? "pro";
if (channel !== "free" && channel !== "pro") {
  throw new Error("Bundle check channel must be 'free' or 'pro'.");
}

const assetsDir = resolve(process.cwd(), "dist/assets");
const bundlePaths = [
  resolve(process.cwd(), "dist/popup.js"),
  resolve(process.cwd(), "dist/options.js"),
  resolve(process.cwd(), "dist/background.js"),
  resolve(process.cwd(), "dist/content.js"),
];

for (const name of await readdir(assetsDir)) {
  if (name.endsWith(".js")) {
    bundlePaths.push(resolve(assetsDir, name));
  }
}

const forbiddenMarkers = [
  "WEBPAGE_BULB_DEV_PLAN_SWITCH",
  "WEBPAGE_BULB_APPLY_PERF_MS",
];
const freeOnlyForbiddenMarkers = [
  "LocalMockProvider",
  "WEBPAGE-BULB-PRO",
  "ProSiteControls",
  "PlanCard",
  "modeSepiaPro",
  "pro-controls-heading",
  "custom-site-css",
  "pro-upgrade",
  "licenseKey",
  "License key",
  "Upgrade",
  "Pro is coming soon",
  "chrome.permissions.request",
  "chrome.scripting",
  "insertCSS",
  "removeCSS",
  "requestSiteStyleAccess",
];

for (const bundlePath of bundlePaths) {
  const source = await readFile(bundlePath, "utf8");
  for (const marker of forbiddenMarkers) {
    if (source.includes(marker)) {
      throw new Error(
        `Development-only code leaked into production: ${marker}`,
      );
    }
    if (channel === "free") {
      if (/\bPro\b/.test(source)) {
        throw new Error("Free-only bundle contains Pro wording.");
      }
      for (const marker of freeOnlyForbiddenMarkers) {
        if (source.includes(marker)) {
          throw new Error(
            `Free-only bundle contains Pro or host-access code: ${marker}`,
          );
        }
      }
    }
  }
}

if (channel === "free") {
  const manifest = JSON.parse(
    await readFile(resolve(process.cwd(), "dist/manifest.json"), "utf8"),
  );
  const expectedPermissions = ["storage", "activeTab", "commands"];
  if (
    JSON.stringify(manifest.permissions) !== JSON.stringify(expectedPermissions)
  ) {
    throw new Error(
      `Free manifest permissions must be ${expectedPermissions.join(", ")}.`,
    );
  }
  if (
    Object.hasOwn(manifest, "optional_host_permissions") ||
    Object.hasOwn(manifest, "host_permissions")
  ) {
    throw new Error("Free manifest must not declare host permissions.");
  }

  const messages = JSON.parse(
    await readFile(
      resolve(process.cwd(), "dist/_locales/en/messages.json"),
      "utf8",
    ),
  );
  for (const [key, value] of Object.entries(messages)) {
    if (
      /\bpro\b|upgrade|license key|WEBPAGE-BULB-PRO/i.test(
        `${key} ${typeof value === "object" && value !== null ? value.message : ""}`,
      )
    ) {
      throw new Error(`Free locale contains a Pro UI string: ${key}`);
    }
  }
  console.log("Free-only bundle and manifest checks passed.");
} else {
  console.log("Production bundles do not contain development-only code.");
}
