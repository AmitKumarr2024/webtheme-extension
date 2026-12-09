import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const developmentEnvironment = {
  mode: "development",
  define: {
    "import.meta.env.DEV": "true",
    "import.meta.env.PROD": "false",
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
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.host_permissions = ["http://127.0.0.1/*", "https://127.0.0.1/*"];
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
