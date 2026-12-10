// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateLuminance, detectPageIsDark } from "./detection";
import { FilterEngine } from "./filter-engine";
import type { ThemeConfig } from "@shared/types";

function config(mode: ThemeConfig["mode"]): ThemeConfig {
  return { mode, brightness: 90, contrast: 110 };
}

describe("page luminance detection", () => {
  beforeEach(() => {
    document.documentElement.style.backgroundColor = "";
    document.body.style.backgroundColor = "";
  });

  it("uses computed background colors and handles transparent layers", () => {
    document.documentElement.style.backgroundColor = "rgb(0, 0, 0)";
    document.body.style.backgroundColor = "rgba(0, 0, 0, 0)";
    expect(detectPageIsDark(document)).toBe(true);

    document.documentElement.style.backgroundColor = "";
    expect(detectPageIsDark(document)).toBe(false);
  });

  it("calculates standard sRGB luminance", () => {
    expect(calculateLuminance(0, 0, 0)).toBe(0);
    expect(calculateLuminance(255, 255, 255)).toBeCloseTo(1);
  });
});

describe("FilterEngine", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.body.style.backgroundColor = "";
    document.documentElement.style.backgroundColor = "rgb(255, 255, 255)";
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "complete",
    });
  });

  it("updates one style element in place and removes it cleanly", () => {
    const engine = new FilterEngine(document, window);
    engine.apply(config("dark"));
    expect(engine.getApplicationStatus()).toBe("dark-active");
    const style = document.getElementById("uwac-filter-theme");
    expect(style).not.toBeNull();
    const initialCss = style?.textContent;

    engine.update({ ...config("dark"), brightness: 105 });
    expect(document.querySelectorAll("#uwac-filter-theme")).toHaveLength(1);
    expect(style?.textContent).not.toBe(initialCss);
    expect(style?.textContent).toContain("color-scheme: dark");
    expect(style?.textContent).not.toContain("filter:");

    engine.remove();
    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    expect(engine.getApplicationStatus()).toBe("analyzing");
  });

  it("does not apply dark styling to a page that is already dark", () => {
    document.documentElement.style.backgroundColor = "rgb(16, 17, 20)";
    document.body.style.backgroundColor = "rgba(0, 0, 0, 0)";
    const engine = new FilterEngine(document, window);

    engine.apply(config("dark"));

    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    expect(engine.getApplicationStatus()).toBe("already-dark");

    engine.update(config("off"));
    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    expect(engine.getApplicationStatus()).toBe("already-dark");
    engine.remove();
  });

  it("reports light and disabled only after the matching render state", () => {
    const engine = new FilterEngine(document, window);
    engine.apply(config("light"));
    expect(engine.getApplicationStatus()).toBe("light-active");

    engine.update(config("off"));
    expect(engine.getApplicationStatus()).toBe("disabled");
    engine.remove();
  });

  it("automatically analyzes while enabled and disconnects its observer when disabled", async () => {
    const engine = new FilterEngine(document, window);
    engine.apply(config("dark"));
    expect(engine.getAnalysisSnapshot().adaptive).toBe(true);

    const lateParagraph = document.createElement("p");
    lateParagraph.textContent = "Added after dark mode";
    document.body.append(lateParagraph);
    await vi.waitFor(() => {
      expect(
        engine.getAnalysisSnapshot().categoryCounts["primary-text"],
      ).toBeGreaterThan(0);
    });

    engine.update(config("off"));
    expect(engine.getAnalysisSnapshot().adaptive).toBe(false);
    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    engine.remove();
  });

  it("reports application failure if the theme stylesheet cannot be attached", () => {
    const engine = new FilterEngine(document, window);
    const append = vi
      .spyOn(document.documentElement, "append")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    engine.apply(config("dark"));

    expect(engine.getApplicationStatus()).toBe("error");
    expect(error).toHaveBeenCalled();
    append.mockRestore();
    error.mockRestore();
    engine.remove();
  });

  it("does not rewrite an unchanged stylesheet", () => {
    const engine = new FilterEngine(document, window);
    const theme = config("dark");
    engine.apply(theme);
    const style = document.getElementById("uwac-filter-theme");
    const mutations = new MutationObserver(() => undefined);
    mutations.observe(style!, { childList: true, characterData: true });

    engine.update(theme);

    expect(mutations.takeRecords()).toHaveLength(0);
    expect(document.querySelectorAll("#uwac-filter-theme")).toHaveLength(1);
    mutations.disconnect();
    engine.remove();
  });

  it("applies the conservative theme while the page is loading", () => {
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "loading",
    });
    document.documentElement.style.backgroundColor = "";
    document.body.style.backgroundColor = "rgb(255, 255, 255)";

    const engine = new FilterEngine(document, window);
    engine.apply(config("dark"));
    expect(document.getElementById("uwac-filter-theme")).not.toBeNull();

    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "interactive",
    });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(document.getElementById("uwac-filter-theme")?.textContent).toContain(
      "color-scheme: dark",
    );
    engine.remove();
  });

  it("waits for the body before checking native darkness or applying dark styles", () => {
    const body = document.body;
    Object.defineProperty(document, "body", {
      configurable: true,
      value: null,
    });
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "loading",
    });

    const engine = new FilterEngine(document, window);
    engine.apply(config("dark"));
    expect(document.getElementById("uwac-filter-theme")).toBeNull();

    Object.defineProperty(document, "body", {
      configurable: true,
      value: body,
    });
    document.documentElement.style.backgroundColor = "rgb(16, 17, 20)";
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "interactive",
    });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    expect(engine.getApplicationStatus()).toBe("already-dark");
    engine.remove();
  });

  it("updates the automatic theme after the system preference resolves", () => {
    const mediaQuery = {
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => mediaQuery),
    });
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "loading",
    });
    document.documentElement.style.backgroundColor = "";
    document.body.style.backgroundColor = "rgb(255, 255, 255)";

    const engine = new FilterEngine(document, window);
    engine.apply(config("auto"));
    expect(document.getElementById("uwac-filter-theme")?.textContent).toContain(
      "color-scheme: dark",
    );

    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "interactive",
    });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(document.getElementById("uwac-filter-theme")?.textContent).toContain(
      "color-scheme: dark",
    );
    engine.remove();
  });

  it("reacts to automatic color-scheme changes and removes its listener", () => {
    let changeListener: (() => void) | undefined;
    const removeEventListener = vi.fn();
    const mediaQuery = {
      matches: false,
      addEventListener: vi.fn((_type: string, listener: () => void) => {
        changeListener = listener;
      }),
      removeEventListener,
    };
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => mediaQuery),
    });

    const engine = new FilterEngine(document, window);
    engine.apply(config("auto"));
    const style = document.getElementById("uwac-filter-theme");
    expect(style?.textContent).toContain("color-scheme: light");
    expect(engine.getApplicationStatus()).toBe("light-active");

    mediaQuery.matches = true;
    changeListener?.();
    expect(style?.textContent).toContain("color-scheme: dark");
    expect(engine.getApplicationStatus()).toBe("dark-active");

    engine.update(config("dark"));
    expect(removeEventListener).toHaveBeenCalled();
    engine.update(config("off"));
    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    expect(removeEventListener).toHaveBeenCalled();
    engine.remove();
  });
});
