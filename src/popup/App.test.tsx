// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { installChromeMock } from "../test/chromeMock";
import { THEME_STATUS_CHANGED } from "@shared/theme-status";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("popup", () => {
  it("offers one per-site dark toggle and saves its on/off state", async () => {
    const user = userEvent.setup();
    const mock = installChromeMock({});
    render(<App />);

    const toggle = await screen.findByRole("switch", {
      name: "Dark mode on this site",
    });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(
      screen.queryByRole("radiogroup", { name: "Appearance mode" }),
    ).toBeNull();
    expect(document.querySelector("details")?.open).toBe(false);

    await user.click(toggle);
    expect(mock.getSettings().sites["example.com"]).toMatchObject({
      enabled: true,
      mode: "dark",
    });
    expect(toggle.getAttribute("aria-checked")).toBe("true");

    await user.click(toggle);
    expect(mock.getSettings().sites["example.com"]?.enabled).toBe(false);
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("keeps the toggle off and explains when a site is already dark", async () => {
    installChromeMock({ themeStatus: "already-dark" });
    render(<App />);

    const toggle = await screen.findByRole("switch", {
      name: "Dark mode on this site",
    });
    expect(await screen.findByText("This site is already dark")).not.toBeNull();
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect((toggle as HTMLButtonElement).disabled).toBe(true);
  });

  it.each([
    "chrome://settings/",
    "https://chromewebstore.google.com/detail/example",
    "https://chrome.google.com/webstore/detail/example",
    "https://example.com/document.pdf",
    "file:///Users/example/document.html",
  ])("shows an unsupported-page state for %s", async (url) => {
    installChromeMock({ url });
    render(<App />);

    expect(
      await screen.findByRole("heading", {
        name: "This page can’t be customized",
      }),
    ).not.toBeNull();
    expect(await screen.findByText("Unsupported Website")).not.toBeNull();
    expect(
      screen.queryByRole("radiogroup", { name: "Appearance mode" }),
    ).toBeNull();
  });

  it("keeps analysis controls out of the popup", async () => {
    const { analysisPort } = installChromeMock({});
    render(<App />);

    expect(
      await screen.findByRole("switch", { name: "Dark mode on this site" }),
    ).not.toBeNull();
    expect(screen.queryByText("Page analysis")).toBeNull();
    expect(screen.queryByRole("button", { name: "Quick scan" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Deep analysis" })).toBeNull();
    expect(
      screen.queryByRole("checkbox", { name: "Adapt to page changes" }),
    ).toBeNull();
    expect(analysisPort.postMessage).not.toHaveBeenCalled();
  });

  it("offers a reload for a supported tab without a content script", async () => {
    const mock = installChromeMock({ url: "https://claude.ai/" });
    mock.chrome.runtime.sendMessage.mockResolvedValue({
      type: "theme-status:response",
      tabId: 1,
      status: "reload-required",
    });
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByText("Reload this tab to turn it on"),
    ).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(mock.chrome.tabs.reload).toHaveBeenCalledWith(1);
  });

  it("shows background-confirmed status and follows live updates for this tab", async () => {
    const mock = installChromeMock({
      settings: {
        schemaVersion: 3,
        global: { enabled: true, defaultMode: "off" },
        sites: { "example.com": { enabled: true, mode: "dark" } },
      },
      themeStatus: "dark-active",
    });
    render(<App />);

    expect(await screen.findByText("On")).not.toBeNull();
    mock.notifyRuntimeMessage({
      type: THEME_STATUS_CHANGED,
      tabId: 99,
      status: "disabled",
    });
    expect(screen.getByText("On")).not.toBeNull();

    mock.notifyRuntimeMessage({
      type: THEME_STATUS_CHANGED,
      tabId: 1,
      status: "light-active",
    });
    expect(await screen.findByText("On")).not.toBeNull();
  });
});
