import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  root: "src",
  publicDir: "../public",
  plugins: [react(), tailwindcss()],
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
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(process.cwd(), "src/popup/index.html"),
        options: resolve(process.cwd(), "src/options/index.html"),
        background: resolve(process.cwd(), "src/background/index.ts"),
      },
      output: {
        entryFileNames: "[name].js",
      },
    },
  },
});
