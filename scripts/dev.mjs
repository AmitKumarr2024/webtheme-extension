import { build } from "vite";
import { resolve } from "node:path";

const developmentEnvironment = {
  "import.meta.env.DEV": "true",
  "import.meta.env.PROD": "false",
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
