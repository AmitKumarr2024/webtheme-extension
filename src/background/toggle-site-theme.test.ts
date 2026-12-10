import { afterEach, describe, expect, it, vi } from "vitest";
import { installChromeMock } from "../test/chromeMock";
import { createDefaultSettings } from "@shared/storage";
import { toggleSiteTheme } from "./toggle-site-theme";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("toggleSiteTheme", () => {
  it("uses the active tab when the command event omits its tab", async () => {
    const mock = installChromeMock({ url: "https://example.com/page" });

    await toggleSiteTheme(undefined);

    expect(mock.getSettings().sites["example.com"]).toMatchObject({
      enabled: true,
      mode: "dark",
    });
    expect(mock.chrome.tabs.query).toHaveBeenCalledWith({
      active: true,
      lastFocusedWindow: true,
    });
  });

  it("toggles a dark site back off and ignores protected pages", async () => {
    const settings = createDefaultSettings();
    settings.sites["example.com"] = { enabled: true, mode: "dark" };
    const mock = installChromeMock({
      settings,
      url: "https://example.com/",
    });

    await toggleSiteTheme(undefined);
    expect(mock.getSettings().sites["example.com"]).toMatchObject({
      enabled: false,
      mode: "dark",
    });

    const protectedPageMock = installChromeMock({
      url: "chrome://extensions/",
    });
    await toggleSiteTheme(undefined);
    expect(protectedPageMock.chrome.storage.local.set).not.toHaveBeenCalled();
  });
});
