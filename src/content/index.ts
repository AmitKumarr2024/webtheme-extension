import { FilterEngine } from "./engine/filter-engine";
import { PAGE_ANALYSIS_PORT, type AnalysisPortCommand } from "./analysis/types";
import { STORAGE_KEYS } from "@shared/constants";
import {
  THEME_STATUS_QUERY,
  THEME_STATUS_REPORT,
  THEME_STATUS_RESPONSE,
  type ThemeStatusState,
} from "@shared/theme-status";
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
let lastReportedThemeStatus: ThemeStatusState | undefined;

function reportThemeStatus(status: ThemeStatusState): void {
  if (lastReportedThemeStatus === status) {
    return;
  }
  lastReportedThemeStatus = status;
  void chrome.runtime
    .sendMessage({ type: THEME_STATUS_REPORT, status })
    .catch((error: unknown) => {
      console.warn("Webpage Bulb could not report page theme status.", error);
    });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseAnalysisCommand(value: unknown): AnalysisPortCommand | undefined {
  if (!isRecord(value) || typeof value.type !== "string") {
    return undefined;
  }
  if (value.type === "analysis:state") {
    return { type: value.type };
  }
  if (
    value.type === "analysis:run" &&
    (value.mode === "quick" || value.mode === "deep")
  ) {
    return { type: value.type, mode: value.mode };
  }
  if (
    value.type === "analysis:adaptive" &&
    typeof value.enabled === "boolean"
  ) {
    return { type: value.type, enabled: value.enabled };
  }
  return undefined;
}

function applyCurrentSettings(): void {
  if (!currentSettings) {
    reportThemeStatus("analyzing");
    return;
  }
  try {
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
    } else {
      engine.update(config);
    }
    reportThemeStatus(engine.getApplicationStatus());
  } catch (error) {
    console.error("Webpage Bulb could not resolve the page appearance.", error);
    reportThemeStatus("error");
  }
}

try {
  engine.subscribeAnalysis(() => {
    reportThemeStatus(engine.getApplicationStatus());
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (isRecord(message) && message.type === THEME_STATUS_QUERY) {
      sendResponse({
        type: THEME_STATUS_RESPONSE,
        status: engine.getApplicationStatus(),
        host: window.location.hostname,
      });
    }
  });

  chrome.runtime.onConnect.addListener((port) => {
    if (
      port.name !== PAGE_ANALYSIS_PORT ||
      (port.sender?.id && port.sender.id !== chrome.runtime.id)
    ) {
      return;
    }

    let connected = true;
    const sendSnapshot = () => {
      if (!connected) {
        return;
      }
      port.postMessage({
        type: "analysis:state",
        snapshot: engine.getAnalysisSnapshot(),
      });
    };
    const unsubscribe = engine.subscribeAnalysis(sendSnapshot);
    port.onMessage.addListener((message: unknown) => {
      const command = parseAnalysisCommand(message);
      if (!command) {
        return;
      }
      if (command.type === "analysis:state") {
        sendSnapshot();
      } else if (command.type === "analysis:run") {
        engine.runAnalysis(command.mode);
      } else {
        engine.setAdaptiveAnalysis(command.enabled);
      }
    });
    port.onDisconnect.addListener(() => {
      connected = false;
      unsubscribe();
    });
    sendSnapshot();
  });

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
