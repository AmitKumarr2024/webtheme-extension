import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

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

for (const bundlePath of bundlePaths) {
  const source = await readFile(bundlePath, "utf8");
  for (const marker of forbiddenMarkers) {
    if (source.includes(marker)) {
      throw new Error(
        `Development-only code leaked into production: ${marker}`,
      );
    }
  }
}

console.log("Production bundles do not contain development-only code.");
