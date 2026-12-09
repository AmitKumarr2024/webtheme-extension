import { FilterEngine } from "./engine/filter-engine";
import { STORAGE_KEYS } from "@shared/constants";
import { readLicenseState, sanitizeLicenseState } from "@shared/entitlement";
import {
  createDefaultSettings,
  readSettings,
  resolveSettings,
  sanitizeSettings,
} from "@shared/storage";
import type { Plan } from "@shared/entitlement";
import type { SettingsData } from "@shared/types";

const engine = new FilterEngine(document, window);
let settingsRevision = 0;
let licenseRevision = 0;
let currentSettings: SettingsData | undefined;
let currentPlan: Plan = "free";

function applyCurrentSettings(): void {
  if (!currentSettings) {
    return;
  }
  const config = resolveSettings(
    currentSettings,
    window.location.hostname,
    currentPlan,
  );
  if (import.meta.env.DEV) {
    const startedAt = performance.now();
    engine.update(config);
    console.info(
      `WEBPAGE_BULB_APPLY_PERF_MS:${(performance.now() - startedAt).toFixed(3)}`,
    );
    return;
  }
  engine.update(config);
}

try {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    if (changes[STORAGE_KEYS.settings]) {
      settingsRevision += 1;
      const newSettings: unknown = changes[STORAGE_KEYS.settings].newValue;
      currentSettings = sanitizeSettings(newSettings);
    }
    if (!__FREE_RELEASE__ && changes[STORAGE_KEYS.license]) {
      licenseRevision += 1;
      const newLicense: unknown = changes[STORAGE_KEYS.license].newValue;
      currentPlan = sanitizeLicenseState(newLicense).plan;
    }
    applyCurrentSettings();
  });
} catch {
  // The extension context may be invalidated while the page is navigating.
}

const initialSettingsRevision = settingsRevision;
const initialLicenseRevision = licenseRevision;
const initialPlanPromise: Promise<Plan> = __FREE_RELEASE__
  ? Promise.resolve("free")
  : readLicenseState().then((license) => license.plan);
void Promise.allSettled([readSettings(), initialPlanPromise]).then(
  (results) => {
    if (settingsRevision === initialSettingsRevision) {
      currentSettings =
        results[0].status === "fulfilled"
          ? results[0].value
          : createDefaultSettings();
    }
    if (licenseRevision === initialLicenseRevision) {
      currentPlan =
        results[1].status === "fulfilled" ? results[1].value : "free";
    }
    applyCurrentSettings();
  },
);
