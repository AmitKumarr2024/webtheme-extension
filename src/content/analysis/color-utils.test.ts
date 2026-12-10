import { describe, expect, it } from "vitest";
import {
  adjustLightness,
  composite,
  contrastRatio,
  ensureContrast,
  getHslLightness,
  parseCssColor,
  toCssColor,
} from "./color-utils";

describe("CSS color conversion and contrast", () => {
  it.each([
    ["#fff", "rgb(255, 255, 255)"],
    ["#1234", "rgb(17, 34, 51)"],
    ["rgb(255 0 0 / 50%)", "rgb(255, 0, 0)"],
    ["hsl(120deg 100% 50%)", "rgb(0, 255, 0)"],
    ["hsla(240, 100%, 50%, .5)", "rgb(0, 0, 255)"],
    ["color(srgb 1 0 0)", "rgb(255, 0, 0)"],
    ["color(display-p3 100% 0% 0%)", "rgb(255, 0, 0)"],
    ["oklab(0.62796 0.22486 0.12585)", "rgb(255, 0, 0)"],
    ["oklch(62.796% 0.25768 29.234)", "rgb(255, 0, 0)"],
  ])("parses %s", (source, expected) => {
    expect(toCssColor(parseCssColor(source)!)).toBe(expected);
  });

  it("parses CIE Lab and LCH colors including negative opponent values", () => {
    expect(parseCssColor("lab(50% -20 30 / 75%)")?.alpha).toBe(0.75);
    expect(parseCssColor("lch(50% 40 270deg)")).toBeDefined();
  });

  it("composites transparent surface colors over their parent", () => {
    const result = composite(
      parseCssColor("rgba(0, 0, 0, 0.5)")!,
      parseCssColor("rgb(255, 255, 255)")!,
    );
    expect(toCssColor(result)).toBe("rgb(128, 128, 128)");
  });

  it("calculates known WCAG contrast and maps lightness without shifting hue", () => {
    expect(
      contrastRatio(parseCssColor("#000")!, parseCssColor("#fff")!),
    ).toBeCloseTo(21);

    const source = parseCssColor("hsl(250 55% 40%)")!;
    const mapped = adjustLightness(source, 0.7);
    expect(getHslLightness(mapped)).toBeCloseTo(0.7);
    expect(mapped.blue).toBeGreaterThan(mapped.green);
    expect(mapped.red).toBeGreaterThan(0);
  });

  it("meets a requested WCAG contrast ratio while preserving the foreground hue", () => {
    const background = parseCssColor("#111318")!;
    const adjusted = ensureContrast(
      parseCssColor("hsl(250 35% 45%)")!,
      background,
      4.5,
    );
    expect(contrastRatio(adjusted, background)).toBeGreaterThanOrEqual(4.5);
    expect(adjusted.red).toBeGreaterThan(0);
    expect(adjusted.blue).toBeGreaterThan(adjusted.green);
  });
});
