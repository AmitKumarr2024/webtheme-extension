import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { SITE_URL } from "./website/site-config";

const root = resolve(process.cwd(), "website");

function escapeAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

const siteMetadata: Plugin = {
  name: "webpage-bulb-site-metadata",
  transformIndexHtml: {
    order: "pre",
    handler(html, context) {
      const sourcePath = context.path.replace(/^\/+/, "");
      const route = sourcePath === "index.html" ? "" : sourcePath;
      const canonicalUrl = new URL(route, `${SITE_URL}/`).href;
      const ogImageUrl = new URL("/og-image.png", `${SITE_URL}/`).href;
      const title =
        html.match(/<title>(.*?)<\/title>/s)?.[1]?.trim() ?? "Webpage Bulb";
      const description =
        html.match(/<meta\s+name="description"\s+content="([^"]*)"/s)?.[1] ??
        "";
      const metadata = [
        `<link rel="canonical" href="${escapeAttribute(canonicalUrl)}" />`,
        `<meta property="og:type" content="website" />`,
        `<meta property="og:url" content="${escapeAttribute(canonicalUrl)}" />`,
        `<meta property="og:title" content="${escapeAttribute(title)}" />`,
        `<meta property="og:description" content="${escapeAttribute(description)}" />`,
        `<meta property="og:image" content="${escapeAttribute(ogImageUrl)}" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
      ].join("\n    ");

      return html.replace("</head>", `    ${metadata}\n  </head>`);
    },
  },
};

export default defineConfig({
  root,
  publicDir: resolve(root, "public"),
  plugins: [react(), siteMetadata],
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
