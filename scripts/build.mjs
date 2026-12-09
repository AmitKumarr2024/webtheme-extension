import { build } from "vite";
import { resolve } from "node:path";

await build();
await build({
  configFile: resolve(process.cwd(), "vite.content.config.ts"),
  build: { emptyOutDir: false },
});
