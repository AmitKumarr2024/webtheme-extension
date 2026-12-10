import { describe, expect, it, vi } from "vitest";
import {
  THEME_STATUS_CHANGED,
  THEME_STATUS_GET,
  THEME_STATUS_REPORT,
  THEME_STATUS_RESPONSE,
  type ThemeStatusState,
} from "@shared/theme-status";
import {
  installThemeStatusController,
  type ThemeStatusApi,
} from "./theme-status";

function createEvent<T>() {
  let listener: T | undefined;
  return {
    addListener: vi.fn((next: T) => {
      listener = next;
    }),
    emit(...args: unknown[]) {
      if (typeof listener === "function") {
        return (listener as (...values: unknown[]) => unknown)(...args);
      }
      return undefined;
    },
  };
}

function createController() {
  const activated = createEvent<(info: { tabId: number }) => void>();
  const updated =
    createEvent<
      (
        tabId: number,
        changeInfo: { status?: string; url?: string },
        tab: { id?: number; url?: string },
      ) => void
    >();
  const removed = createEvent<(tabId: number) => void>();
  const message =
    createEvent<
      (
        value: unknown,
        sender: { id?: string; url?: string; tab?: { id?: number } },
        sendResponse: (response: unknown) => void,
      ) => boolean | void
    >();

  const api: ThemeStatusApi = {
    action: {
      setBadgeText: vi.fn(async () => undefined),
      setBadgeBackgroundColor: vi.fn(async () => undefined),
      setBadgeTextColor: vi.fn(async () => undefined),
    },
    tabs: {
      onActivated: activated,
      onUpdated: updated,
      onRemoved: removed,
      get: vi.fn(async (tabId) => ({
        id: tabId,
        url:
          tabId === 11
            ? "https://dark.example/"
            : tabId === 12
              ? "https://light.example/"
              : "https://example.com/",
        status: "complete",
      })),
      sendMessage: vi.fn(async () => ({
        type: THEME_STATUS_RESPONSE,
        status: "light-active" satisfies ThemeStatusState,
      })),
    },
    runtime: {
      id: "extension-id",
      onMessage: message,
      sendMessage: vi.fn(async () => undefined),
    },
  };

  installThemeStatusController(api);

  function report(tabId: number, url: string, status: ThemeStatusState): void {
    message.emit(
      { type: THEME_STATUS_REPORT, status },
      { id: "extension-id", tab: { id: tabId }, url },
      vi.fn(),
    );
  }

  return { api, activated, updated, removed, message, report };
}

describe("tab-specific toolbar theme status", () => {
  it.each([
    ["dark-active", "ON", "#16803c"],
    ["light-active", "ON", "#2563eb"],
    ["disabled", "OFF", "#6b7280"],
    ["analyzing", "...", "#b7791f"],
    ["reload-required", "R", "#b7791f"],
    ["unsupported", "—", "#6b7280"],
    ["error", "!", "#b42318"],
  ] as const)(
    "renders %s with its matching badge",
    async (status, text, color) => {
      const { api, report } = createController();

      report(4, "https://example.com/", status);

      expect(api.action.setBadgeText).toHaveBeenCalledWith({
        text,
        tabId: 4,
      });
      expect(api.action.setBadgeBackgroundColor).toHaveBeenCalledWith({
        color,
        tabId: 4,
      });
      expect(api.action.setBadgeTextColor).toHaveBeenCalledWith({
        color: "#ffffff",
        tabId: 4,
      });
    },
  );

  it("keeps status independent per tab and reapplies it on tab activation", async () => {
    const { api, activated, report } = createController();
    report(11, "https://dark.example/", "dark-active");
    report(12, "https://light.example/", "light-active");

    activated.emit({ tabId: 11 });

    expect(api.action.setBadgeText).toHaveBeenLastCalledWith({
      text: "ON",
      tabId: 11,
    });
    expect(api.action.setBadgeBackgroundColor).toHaveBeenLastCalledWith({
      color: "#16803c",
      tabId: 11,
    });
    expect(api.action.setBadgeBackgroundColor).toHaveBeenCalledWith({
      color: "#2563eb",
      tabId: 12,
    });
  });

  it("shows analyzing during refresh, then restores content-confirmed status", async () => {
    const { api, updated } = createController();
    updated.emit(7, { status: "loading" }, { url: "https://example.com/" });
    expect(api.action.setBadgeText).toHaveBeenCalledWith({
      text: "...",
      tabId: 7,
    });

    updated.emit(7, { status: "complete" }, { url: "https://example.com/" });
    await vi.waitFor(() => {
      expect(api.action.setBadgeText).toHaveBeenLastCalledWith({
        text: "ON",
        tabId: 7,
      });
    });
    expect(api.tabs.sendMessage).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ type: "theme-status:query" }),
    );
  });

  it("requests a reload when a supported page has no content-script receiver", async () => {
    const { api, updated } = createController();
    vi.mocked(api.tabs.sendMessage).mockRejectedValue(
      new Error(
        "Could not establish connection. Receiving end does not exist.",
      ),
    );

    updated.emit(21, { status: "complete" }, { url: "https://claude.ai/" });

    await vi.waitFor(() => {
      expect(api.action.setBadgeText).toHaveBeenLastCalledWith({
        text: "R",
        tabId: 21,
      });
    });
    expect(api.action.setBadgeBackgroundColor).toHaveBeenLastCalledWith({
      color: "#b7791f",
      tabId: 21,
    });
  });

  it("preserves active state on same-host SPA URLs and clears closed tabs", () => {
    const { api, updated, removed, report } = createController();
    report(8, "https://example.com/", "dark-active");
    const callCount = vi.mocked(api.action.setBadgeText).mock.calls.length;

    updated.emit(
      8,
      { url: "https://example.com/client-route" },
      { url: "https://example.com/client-route" },
    );
    expect(api.action.setBadgeText).toHaveBeenCalledTimes(callCount);

    removed.emit(8);
    updated.emit(8, { status: "complete" }, { url: "chrome://settings/" });
    expect(api.action.setBadgeText).toHaveBeenLastCalledWith({
      text: "—",
      tabId: 8,
    });
  });

  it("ignores delayed status reports from a previous page host", () => {
    const { api, updated, report } = createController();
    report(10, "https://first.example/", "dark-active");
    updated.emit(
      10,
      { status: "loading", url: "https://second.example/" },
      { url: "https://second.example/" },
    );
    report(10, "https://first.example/", "dark-active");

    expect(api.action.setBadgeText).toHaveBeenLastCalledWith({
      text: "...",
      tabId: 10,
    });
    report(10, "https://second.example/", "light-active");
    expect(api.action.setBadgeBackgroundColor).toHaveBeenLastCalledWith({
      color: "#2563eb",
      tabId: 10,
    });
  });

  it("returns the same tab status to the popup and broadcasts updates", () => {
    const { api, message, report } = createController();
    report(9, "https://example.com/", "dark-active");

    let response: unknown;
    message.emit(
      { type: THEME_STATUS_GET, tabId: 9 },
      { id: "extension-id" },
      (value: unknown) => {
        response = value;
      },
    );

    expect(response).toEqual({
      type: THEME_STATUS_RESPONSE,
      tabId: 9,
      status: "dark-active",
      host: "example.com",
    });
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: THEME_STATUS_CHANGED,
      tabId: 9,
      status: "dark-active",
    });
  });
});
