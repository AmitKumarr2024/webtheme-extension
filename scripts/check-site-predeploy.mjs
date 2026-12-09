import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const config = await readFile(
  resolve(process.cwd(), "website/site-config.ts"),
  "utf8",
);
const emailSetting = config.match(
  /export const SUPPORT_EMAIL\s*=\s*(["'])(.*?)\1\s*;/,
);

if (!emailSetting) {
  throw new Error("Could not read SUPPORT_EMAIL from website/site-config.ts.");
}

const supportEmail = emailSetting[2].trim();
const productionMode =
  process.env.NODE_ENV === "production" ||
  process.argv.includes("--production");

if (!supportEmail) {
  console.error(
    "\n!!! PREDEPLOY WARNING: SUPPORT_EMAIL is empty in website/site-config.ts. !!!\n",
  );
  if (productionMode) {
    console.error("Production predeploy blocked until a support email is set.");
    process.exitCode = 1;
  } else {
    console.warn("Set a real support address before production deployment.");
  }
} else {
  console.log("Predeploy support-contact check passed.");
}
