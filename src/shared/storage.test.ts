import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDefaultSettings,
  readSettings,
  resolveSettings,
  sanitizeSettings,
  writeSettings,
} from "./storage";
import type { SettingsData } from "./types";

describe("settings", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves site overrides before global defaults", () => {
    const settings: SettingsData = {
      schemaVersion: 2,
      global: { enabled: true, defaultMode: "light" },
      sites: {
        "example.com": { mode: "dark", brightness: 110 },
        "off.example": { enabled: false, mode: "dark" },
      },
    };

    expect(resolveSettings(settings, "EXAMPLE.COM")).toEqual({
      mode: "dark",
      brightness: 110,
      contrast: 100,
      warmth: 0,
      backgroundColor: undefined,
      textColor: undefined,
    });
    expect(resolveSettings(settings, "other.example")).toEqual({
      mode: "light",
      brightness: 100,
      contrast: 100,
      warmth: 0,
      backgroundColor: undefined,
      textColor: undefined,
    });
    expect(resolveSettings(settings, "off.example").mode).toBe("off");
  });

  it("treats the global disable switch as a master off state", () => {
    const settings: SettingsData = {
      schemaVersion: 2,
      global: { enabled: false, defaultMode: "light" },
      sites: { "example.com": { enabled: true, mode: "dark" } },
    };

    expect(resolveSettings(settings, "example.com").mode).toBe("off");
  });

  it("sanitizes corrupt values and clamps stored percentages", () => {
    const settings = sanitizeSettings({
      schemaVersion: 2,
      global: { enabled: "yes", defaultMode: "sepia" },
      sites: {
        "EXAMPLE.COM": {
          enabled: true,
          mode: "sepia",
          brightness: 500,
          contrast: 5,
          unexpected: "ignored",
        },
        "invalid host": { mode: "dark" },
      },
    });

    expect(settings.global).toEqual({ enabled: true, defaultMode: "sepia" });
    expect(settings.sites).toEqual({
      "example.com": {
        enabled: true,
        mode: "sepia",
        brightness: 150,
        contrast: 50,
      },
    });
  });

  it("falls back to defaults for unsupported or corrupt schema data", () => {
    expect(sanitizeSettings({ schemaVersion: 8 })).toEqual(
      createDefaultSettings(),
    );
    expect(sanitizeSettings(null)).toEqual(createDefaultSettings());
  });

  it("migrates version-one settings while adding the current schema version", () => {
    expect(
      sanitizeSettings({
        schemaVersion: 1,
        global: { enabled: false, defaultMode: "dark" },
        sites: { "example.com": { mode: "light", brightness: 110 } },
      }),
    ).toEqual({
      schemaVersion: 2,
      global: { enabled: false, defaultMode: "dark" },
      sites: { "example.com": { mode: "light", brightness: 110 } },
    });
  });

  it("reads sanitized settings through the typed storage wrapper", async () => {
    const get = vi.fn().mockResolvedValue({
      settings: {
        schemaVersion: 2,
        global: { enabled: true, defaultMode: "dark" },
        sites: {},
      },
    });
    vi.stubGlobal("chrome", {
      storage: { local: { get, set: vi.fn(), remove: vi.fn() } },
    });

    await expect(readSettings()).resolves.toMatchObject({
      global: { enabled: true, defaultMode: "dark" },
    });
    expect(get).toHaveBeenCalledWith("settings");
  });

  it("surfaces storage write failures with context", async () => {
    const set = vi.fn().mockRejectedValue(new Error("quota exceeded"));
    vi.stubGlobal("chrome", {
      storage: { local: { get: vi.fn(), set, remove: vi.fn() } },
    });

    await expect(writeSettings(createDefaultSettings())).rejects.toThrow(
      "Failed to write extension settings: quota exceeded",
    );
  });
});
