import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "src",
  publicDir: false,
  define: {
    __FREE_RELEASE__: JSON.stringify(
      process.env.VITE_RELEASE_CHANNEL === "free",
    ),
  },
  resolve: {
    alias: {
      "@shared": resolve(process.cwd(), "src/shared"),
    },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(process.cwd(), "src/content/index.ts"),
      name: "AppearanceCustomizerContent",
      formats: ["iife"],
      fileName: () => "content.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
