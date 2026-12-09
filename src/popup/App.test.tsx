// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { installChromeMock } from "../test/chromeMock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("popup", () => {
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
    expect(
      screen.queryByRole("radiogroup", { name: "Appearance mode" }),
    ).toBeNull();
  });
});
