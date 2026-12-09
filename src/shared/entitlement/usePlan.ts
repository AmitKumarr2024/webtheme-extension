import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@shared/constants";
import { readLicenseState, sanitizeLicenseState } from "./license";
import type { LicenseState } from "./license";

export function usePlan(): LicenseState {
  const [license, setLicense] = useState<LicenseState>({ plan: "free" });

  useEffect(() => {
    let active = true;
    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string,
    ) => {
      if (active && areaName === "local" && changes[STORAGE_KEYS.license]) {
        const value: unknown = changes[STORAGE_KEYS.license].newValue;
        setLicense(sanitizeLicenseState(value));
      }
    };

    chrome.storage.onChanged.addListener(listener);
    void readLicenseState()
      .then((value) => {
        if (active) {
          setLicense(value);
        }
      })
      .catch(() => {
        if (active) {
          setLicense({ plan: "free" });
        }
      });

    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  return license;
}
