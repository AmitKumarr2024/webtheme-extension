import { build } from "vite";
import { resolve } from "node:path";
import { configureReleaseOutput } from "./configure-release.mjs";

const channel = process.argv[2] ?? process.env.VITE_RELEASE_CHANNEL ?? "pro";
if (channel !== "free" && channel !== "pro") {
  throw new Error("Build channel must be 'free' or 'pro'.");
}
process.env.VITE_RELEASE_CHANNEL = channel;

await build();
await build({
  configFile: resolve(process.cwd(), "vite.content.config.ts"),
  build: { emptyOutDir: false },
});
await configureReleaseOutput(resolve(process.cwd(), "dist"), channel);
