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

  it("connects page analysis controls to the active tab", async () => {
    const user = userEvent.setup();
    const { analysisPort } = installChromeMock({});
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Page analysis" }),
    ).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Quick scan" }));
    await user.click(screen.getByRole("button", { name: "Deep analysis" }));
    await user.click(
      screen.getByRole("checkbox", { name: "Adapt to page changes" }),
    );

    expect(analysisPort.postMessage).toHaveBeenCalledWith({
      type: "analysis:state",
    });
    expect(analysisPort.postMessage).toHaveBeenCalledWith({
      type: "analysis:run",
      mode: "quick",
    });
    expect(analysisPort.postMessage).toHaveBeenCalledWith({
      type: "analysis:run",
      mode: "deep",
    });
    expect(analysisPort.postMessage).toHaveBeenCalledWith({
      type: "analysis:adaptive",
      enabled: true,
    });
  });

  it("shows background-confirmed status and follows live updates for this tab", async () => {
    const mock = installChromeMock({ themeStatus: "dark-active" });
    render(<App />);

    expect(await screen.findByText("Dark Mode Active")).not.toBeNull();
    mock.notifyRuntimeMessage({
      type: THEME_STATUS_CHANGED,
      tabId: 99,
      status: "disabled",
    });
    expect(screen.getByText("Dark Mode Active")).not.toBeNull();

    mock.notifyRuntimeMessage({
      type: THEME_STATUS_CHANGED,
      tabId: 1,
      status: "light-active",
    });
    expect(await screen.findByText("Light Mode Active")).not.toBeNull();
  });
});
