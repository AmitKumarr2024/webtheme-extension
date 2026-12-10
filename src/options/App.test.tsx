// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { installChromeMock } from "../test/chromeMock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("options page", () => {
  it("keeps Follow system theme as one global option", async () => {
    const mock = installChromeMock();
    const user = userEvent.setup();
    render(<App />);

    const followSystem = await screen.findByRole("switch", {
      name: "Follow system theme",
    });
    expect(followSystem.getAttribute("aria-checked")).toBe("false");
    await user.click(followSystem);
    expect(mock.getSettings().global.defaultMode).toBe("auto");
    await user.click(followSystem);
    expect(mock.getSettings().global.defaultMode).toBe("off");
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("filters saved sites by hostname", async () => {
    installChromeMock({
      settings: {
        schemaVersion: 3,
        global: { enabled: true, defaultMode: "off" },
        sites: {
          "github.com": { mode: "dark" },
          "wikipedia.org": { mode: "light" },
        },
      },
    });
    const user = userEvent.setup();
    render(<App />);

    const search = await screen.findByRole("searchbox", {
      name: "Search saved sites",
    });
    await user.type(search, "wiki");

    expect(document.querySelector(".site-row__hostname")?.textContent).toBe(
      "wikipedia.org",
    );
    expect(
      Array.from(document.querySelectorAll(".site-row__hostname")).some(
        (element) => element.textContent === "github.com",
      ),
    ).toBe(false);
  });

  it("requires in-page confirmation to clear sites and reset everything", async () => {
    const mock = installChromeMock({
      settings: {
        schemaVersion: 3,
        global: { enabled: false, defaultMode: "dark" },
        sites: { "example.com": { mode: "dark" } },
      },
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      await screen.findByRole("button", { name: "Clear all site settings" }),
    );
    expect(
      screen.getByText(
        "Remove every saved site override? Your global settings will stay.",
      ),
    ).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(mock.getSettings().sites).toEqual({});

    await user.click(screen.getByRole("button", { name: "Reset everything" }));
    expect(
      screen.getByText(
        "Restore all settings to their defaults and remove every site override?",
      ),
    ).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Reset settings" }));
    expect(mock.getSettings()).toEqual({
      schemaVersion: 3,
      global: { enabled: true, defaultMode: "off" },
      sites: {},
    });
  });
});
