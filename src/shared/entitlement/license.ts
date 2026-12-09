import { STORAGE_KEYS } from "@shared/constants";
import type { Plan } from "./features";

export interface LicenseState {
  plan: Plan;
  key?: string;
  validatedAt?: number;
}

export interface LicenseProvider {
  activate(key: string): Promise<LicenseState>;
  refresh(): Promise<LicenseState>;
  deactivate(): Promise<LicenseState>;
}

const DEMO_LICENSE_KEY = "WEBPAGE-BULB-PRO";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function sanitizeLicenseState(value: unknown): LicenseState {
  if (!isRecord(value) || value.plan !== "pro") {
    return { plan: "free" };
  }

  const key =
    typeof value.key === "string" &&
    value.key.length <= 128 &&
    /^[A-Z0-9-]+$/.test(value.key)
      ? value.key
      : undefined;
  const validatedAt =
    typeof value.validatedAt === "number" &&
    Number.isFinite(value.validatedAt) &&
    value.validatedAt > 0 &&
    value.validatedAt <= Date.now()
      ? value.validatedAt
      : undefined;

  if (!key || !validatedAt) {
    return { plan: "free" };
  }
  return { plan: "pro", key, validatedAt };
}

export async function readLicenseState(): Promise<LicenseState> {
  try {
    const stored = await chrome.storage.local.get(STORAGE_KEYS.license);
    const value: unknown = stored[STORAGE_KEYS.license];
    return sanitizeLicenseState(value);
  } catch (error) {
    throw new Error("Failed to read local license state.", { cause: error });
  }
}

export async function writeLicenseState(state: LicenseState): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.license]: sanitizeLicenseState(state),
    });
  } catch (error) {
    throw new Error("Failed to write local license state.", { cause: error });
  }
}

/** Local development stub; replace with a server-validated provider in a later phase. */
export class LocalMockProvider implements LicenseProvider {
  async activate(key: string): Promise<LicenseState> {
    if (import.meta.env.PROD) {
      throw new Error("License activation is not available in this build.");
    }
    if (key.trim().toUpperCase() !== DEMO_LICENSE_KEY) {
      throw new Error("That demo license key is not recognized.");
    }
    const state: LicenseState = {
      plan: "pro",
      key: DEMO_LICENSE_KEY,
      validatedAt: Date.now(),
    };
    await writeLicenseState(state);
    return state;
  }

  async refresh(): Promise<LicenseState> {
    return readLicenseState();
  }

  async deactivate(): Promise<LicenseState> {
    const state: LicenseState = { plan: "free" };
    await writeLicenseState(state);
    return state;
  }

  async setDevelopmentPlan(plan: Plan): Promise<LicenseState> {
    if (import.meta.env.PROD) {
      throw new Error("The development plan switch is unavailable.");
    }
    const state: LicenseState =
      plan === "pro"
        ? {
            plan: "pro",
            key: DEMO_LICENSE_KEY,
            validatedAt: Date.now(),
          }
        : { plan: "free" };
    await writeLicenseState(state);
    return state;
  }
}
