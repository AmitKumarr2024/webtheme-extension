import { useCallback, useEffect, useState } from "react";
import { STORAGE_KEYS } from "@shared/constants";
import { readSettings, sanitizeSettings, writeSettings } from "@shared/storage";
import type { SettingsData } from "@shared/types";

type SettingsStatus = "loading" | "ready" | "error";

interface UseSettingsResult {
  settings: SettingsData | null;
  status: SettingsStatus;
  writeFailed: boolean;
  saveSettings: (settings: SettingsData) => Promise<boolean>;
}

export function useSettings(): UseSettingsResult {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [status, setStatus] = useState<SettingsStatus>("loading");
  const [writeFailed, setWriteFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let changeCount = 0;
    let listenerRegistered = false;

    const updateFromStorage = (value: unknown) => {
      const next = sanitizeSettings(value);
      setWriteFailed(false);
      setSettings(next);
      setStatus("ready");
    };

    const onChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string,
    ) => {
      if (!active || areaName !== "local" || !changes[STORAGE_KEYS.settings]) {
        return;
      }
      changeCount += 1;
      const value: unknown = changes[STORAGE_KEYS.settings].newValue;
      updateFromStorage(value);
    };

    try {
      chrome.storage.onChanged.addListener(onChanged);
      listenerRegistered = true;
    } catch {
      if (active) {
        setStatus("error");
      }
    }

    const readCount = changeCount;
    void readSettings()
      .then((result) => {
        if (active && readCount === changeCount) {
          updateFromStorage(result);
        }
      })
      .catch(() => {
        if (active && readCount === changeCount) {
          setStatus("error");
        }
      });

    return () => {
      active = false;
      if (listenerRegistered) {
        try {
          chrome.storage.onChanged.removeListener(onChanged);
        } catch {
          return;
        }
      }
    };
  }, []);

  const saveSettings = useCallback(
    async (next: SettingsData): Promise<boolean> => {
      setWriteFailed(false);
      const sanitized = sanitizeSettings(next);
      try {
        await writeSettings(sanitized);
        setSettings(sanitized);
        setStatus("ready");
        return true;
      } catch {
        setWriteFailed(true);
        return false;
      }
    },
    [],
  );

  return { settings, status, writeFailed, saveSettings };
}
