// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { calculateLuminance, detectPageIsDark } from "./detection";
import { FilterEngine, generateFilterCss } from "./filter-engine";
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

describe("filter CSS", () => {
  it("inverts light pages for dark mode but leaves dark pages alone", () => {
    expect(generateFilterCss(config("dark"), false, false)).toContain(
      "invert(1)",
    );
    expect(generateFilterCss(config("dark"), true, false)).toBe("");
  });

  it("inverts only dark pages for light mode", () => {
    expect(generateFilterCss(config("light"), true, false)).toContain(
      "brightness(90%)",
    );
    expect(generateFilterCss(config("light"), false, false)).toBe("");
  });

  it("applies sepia and a controlled warm reading tone", () => {
    const css = generateFilterCss(
      { ...config("sepia"), warmth: 38 },
      false,
      false,
    );
    expect(css).toContain("sepia(38%)");
    expect(css).not.toContain("invert(1)");
  });

  it("resolves auto from the system preference and leaves off unchanged", () => {
    expect(generateFilterCss(config("auto"), false, true)).toContain(
      "invert(1)",
    );
    expect(generateFilterCss(config("auto"), true, false)).toContain(
      "invert(1)",
    );
    expect(generateFilterCss(config("off"), false, true)).toBe("");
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
    const style = document.getElementById("uwac-filter-theme");
    expect(style).not.toBeNull();

    engine.update({ ...config("dark"), brightness: 105 });
    expect(document.querySelectorAll("#uwac-filter-theme")).toHaveLength(1);
    expect(style?.textContent).toContain("brightness(105%)");

    engine.remove();
    expect(document.getElementById("uwac-filter-theme")).toBeNull();
  });

  it("applies dark early and removes the filter after dark-page detection", () => {
    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "loading",
    });
    document.documentElement.style.backgroundColor = "";
    document.body.style.backgroundColor = "rgb(0, 0, 0)";

    const engine = new FilterEngine(document, window);
    engine.apply(config("dark"));
    expect(document.getElementById("uwac-filter-theme")).not.toBeNull();

    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "interactive",
    });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(document.getElementById("uwac-filter-theme")).toBeNull();
    engine.remove();
  });

  it("also corrects an early auto-dark filter after detection", () => {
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
    document.body.style.backgroundColor = "rgb(0, 0, 0)";

    const engine = new FilterEngine(document, window);
    engine.apply(config("auto"));
    expect(document.getElementById("uwac-filter-theme")).not.toBeNull();

    Object.defineProperty(document, "readyState", {
      configurable: true,
      value: "interactive",
    });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(document.getElementById("uwac-filter-theme")).toBeNull();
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
    expect(document.getElementById("uwac-filter-theme")).toBeNull();

    mediaQuery.matches = true;
    changeListener?.();
    expect(document.getElementById("uwac-filter-theme")).not.toBeNull();

    engine.update(config("dark"));
    expect(removeEventListener).toHaveBeenCalled();
    engine.remove();
  });
});
