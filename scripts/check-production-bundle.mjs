import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

const assetsDir = resolve(process.cwd(), "dist/assets");
const bundlePaths = [
  resolve(process.cwd(), "dist/popup.js"),
  resolve(process.cwd(), "dist/options.js"),
  resolve(process.cwd(), "dist/background.js"),
];

for (const name of await readdir(assetsDir)) {
  if (name.endsWith(".js")) {
    bundlePaths.push(resolve(assetsDir, name));
  }
}

for (const bundlePath of bundlePaths) {
  const source = await readFile(bundlePath, "utf8");
  if (source.includes("WEBPAGE_BULB_DEV_PLAN_SWITCH")) {
    throw new Error(
      `Development plan switch leaked into production bundle: ${bundlePath}`,
    );
  }
}

console.log("Production bundles do not contain the development plan switch.");
