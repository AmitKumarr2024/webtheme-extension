import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { configureReleaseOutput } from "./configure-release.mjs";

const channel = process.argv[2] ?? process.env.VITE_RELEASE_CHANNEL ?? "pro";
if (channel !== "free" && channel !== "pro") {
  throw new Error("E2E build channel must be 'free' or 'pro'.");
}
process.env.VITE_RELEASE_CHANNEL = channel;
const developmentEnvironment = {
  mode: "development",
  define: {
    "import.meta.env.DEV": "true",
    "import.meta.env.PROD": "false",
    __FREE_RELEASE__: JSON.stringify(channel === "free"),
  },
};

await build({
  ...developmentEnvironment,
  build: { emptyOutDir: true },
});
await build({
  configFile: resolve(process.cwd(), "vite.content.config.ts"),
  ...developmentEnvironment,
  build: { emptyOutDir: false },
});

const manifestPath = resolve(process.cwd(), "dist/manifest.json");
await configureReleaseOutput(resolve(process.cwd(), "dist"), channel);
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (channel === "pro") {
  manifest.host_permissions = [
    "http://127.0.0.1/*",
    "https://127.0.0.1/*",
    "https://youtube.com/*",
    "https://www.youtube.com/*",
  ];
}
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
