import { build } from "vite";
import { resolve } from "node:path";

const developmentEnvironment = {
  "import.meta.env.DEV": "true",
  "import.meta.env.PROD": "false",
  __FREE_RELEASE__: JSON.stringify(process.env.VITE_RELEASE_CHANNEL === "free"),
};

await build({
  mode: "development",
  define: developmentEnvironment,
  build: { watch: {} },
});
await build({
  configFile: resolve(process.cwd(), "vite.content.config.ts"),
  mode: "development",
  define: developmentEnvironment,
  build: { emptyOutDir: false, watch: {} },
});
