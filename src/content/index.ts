import { FilterEngine } from "./engine/filter-engine";
import { STORAGE_KEYS } from "@shared/constants";
import {
  createDefaultSettings,
  readSettings,
  resolveSettings,
  sanitizeSettings,
} from "@shared/storage";

const engine = new FilterEngine(document, window);
let receivedSettingsChange = 0;

function applySettings(value: unknown): void {
  engine.update(
    resolveSettings(sanitizeSettings(value), window.location.hostname),
  );
}

try {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes[STORAGE_KEYS.settings]) {
      return;
    }

    receivedSettingsChange += 1;
    const newValue: unknown = changes[STORAGE_KEYS.settings].newValue;
    applySettings(newValue);
  });
} catch {
  // The extension context may be invalidated while the page is navigating.
}

const changeCountAtRead = receivedSettingsChange;
void readSettings()
  .then((settings) => {
    if (changeCountAtRead === receivedSettingsChange) {
      applySettings(settings);
    }
  })
  .catch(() => {
    if (changeCountAtRead === receivedSettingsChange) {
      applySettings(createDefaultSettings());
    }
  });
