import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

const root = resolve(process.cwd(), "website");

export default defineConfig({
  root,
  publicDir: resolve(root, "public"),
  plugins: [react()],
  build: {
    outDir: resolve(process.cwd(), "site-dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(root, "index.html"),
        privacy: resolve(root, "privacy.html"),
        terms: resolve(root, "terms.html"),
        refunds: resolve(root, "refunds.html"),
      },
    },
  },
});
