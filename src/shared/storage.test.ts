import { afterEach, describe, expect, it, vi } from "vitest";
import { getStoredValue, setStoredValue } from "./storage";

describe("storage wrapper", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reads a typed value from chrome.storage.local", async () => {
    const get = vi.fn().mockResolvedValue({
      preferencesBySite: { "example.com": { mode: "dark" } },
    });
    vi.stubGlobal("chrome", {
      storage: { local: { get, set: vi.fn(), remove: vi.fn() } },
    });

    await expect(getStoredValue("preferencesBySite")).resolves.toEqual({
      "example.com": { mode: "dark" },
    });
    expect(get).toHaveBeenCalledWith("preferencesBySite");
  });

  it("surfaces storage failures with operation and key context", async () => {
    const set = vi.fn().mockRejectedValue(new Error("quota exceeded"));
    vi.stubGlobal("chrome", {
      storage: { local: { get: vi.fn(), set, remove: vi.fn() } },
    });

    await expect(setStoredValue("preferencesBySite", {})).rejects.toThrow(
      'Failed to write storage key "preferencesBySite": quota exceeded',
    );
  });
});
