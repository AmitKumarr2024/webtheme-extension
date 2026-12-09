import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Script } from "node:vm";

const bundlePath = resolve(process.cwd(), "dist/content.js");
let source;

try {
  source = await readFile(bundlePath, "utf8");
} catch (error) {
  throw new Error(`Built content script is missing at ${bundlePath}`, {
    cause: error,
  });
}

if (/\bimport\s*\(/.test(source)) {
  throw new Error("Built content script contains a dynamic import.");
}

try {
  new Script(source, { filename: bundlePath });
} catch (error) {
  throw new Error(
    "Built content script is not a self-contained classic script (import/export syntax found).",
    { cause: error },
  );
}

console.log("Content script bundle is a self-contained classic script.");
