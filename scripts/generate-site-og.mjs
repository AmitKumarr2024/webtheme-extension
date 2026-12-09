import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import sharp from "sharp";

const root = process.cwd();
const output = resolve(root, "website/public/og-image.png");
const logo = await readFile(resolve(root, "public/icons/webpage-bulb.svg"));
const logoData = `data:image/svg+xml;base64,${logo.toString("base64")}`;
const artwork = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="background" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#100c20" />
      <stop offset="1" stop-color="#090713" />
    </linearGradient>
    <radialGradient id="glow">
      <stop offset="0" stop-color="#8b5cf6" stop-opacity=".26" />
      <stop offset="1" stop-color="#8b5cf6" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#background)" />
  <ellipse cx="900" cy="170" rx="440" ry="360" fill="url(#glow)" />
  <rect x="96" y="185" width="116" height="116" rx="28" fill="#151126" stroke="#a78bfa" stroke-opacity=".35" />
  <image href="${logoData}" x="108" y="197" width="92" height="92" />
  <text x="96" y="385" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="68" font-weight="650">Webpage Bulb</text>
  <text x="100" y="455" fill="#d3cede" font-family="Inter, Arial, sans-serif" font-size="30">Your web, your way.</text>
  <text x="100" y="510" fill="#a6a1b5" font-family="Inter, Arial, sans-serif" font-size="22">Dark, Light and Auto appearance controls.</text>
  <rect x="820" y="185" width="280" height="240" rx="22" fill="#151126" stroke="#ffffff" stroke-opacity=".14" />
  <rect x="844" y="210" width="232" height="92" rx="13" fill="#f7f5f0" />
  <rect x="844" y="318" width="232" height="82" rx="13" fill="#171621" />
  <circle cx="884" cy="256" r="13" fill="#facc15" />
  <circle cx="884" cy="359" r="13" fill="#a78bfa" />
  <rect x="912" y="247" width="126" height="8" rx="4" fill="#655f72" />
  <rect x="912" y="266" width="94" height="6" rx="3" fill="#9080d2" />
  <rect x="912" y="350" width="126" height="8" rx="4" fill="#d3cede" />
  <rect x="912" y="369" width="94" height="6" rx="3" fill="#8c8799" />
</svg>`;

await mkdir(dirname(output), { recursive: true });
await sharp(Buffer.from(artwork)).png({ compressionLevel: 9 }).toFile(output);
console.log("Generated website Open Graph image (1200x630).");
