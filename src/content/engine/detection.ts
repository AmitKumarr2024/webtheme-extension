import { DARK_PAGE_LUMINANCE_THRESHOLD } from "@shared/constants";

interface Rgba {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

function parseChannel(value: string): number | undefined {
  const percentage = value.endsWith("%");
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) {
    return undefined;
  }
  return Math.min(255, Math.max(0, percentage ? (number / 100) * 255 : number));
}

function parseAlpha(value: string | undefined): number {
  if (value === undefined) {
    return 1;
  }
  const percentage = value.endsWith("%");
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) {
    return 1;
  }
  return Math.min(1, Math.max(0, percentage ? number / 100 : number));
}

function parseColor(value: string): Rgba | undefined {
  const match = value.match(/^rgba?\((.*)\)$/i);
  if (!match) {
    return undefined;
  }

  const channels = match[1]
    .replace("/", " ")
    .trim()
    .split(/[\s,]+/);
  if (channels.length < 3) {
    return undefined;
  }

  const [red, green, blue] = channels.slice(0, 3).map(parseChannel);
  if (red === undefined || green === undefined || blue === undefined) {
    return undefined;
  }

  return { red, green, blue, alpha: parseAlpha(channels[3]) };
}

function composite(foreground: Rgba, background: Rgba): Rgba {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
  if (alpha === 0) {
    return { red: 255, green: 255, blue: 255, alpha: 1 };
  }

  return {
    red:
      (foreground.red * foreground.alpha +
        background.red * background.alpha * (1 - foreground.alpha)) /
      alpha,
    green:
      (foreground.green * foreground.alpha +
        background.green * background.alpha * (1 - foreground.alpha)) /
      alpha,
    blue:
      (foreground.blue * foreground.alpha +
        background.blue * background.alpha * (1 - foreground.alpha)) /
      alpha,
    alpha,
  };
}

function linearize(channel: number): number {
  const normalized = channel / 255;
  return normalized <= 0.04045
    ? normalized / 12.92
    : ((normalized + 0.055) / 1.055) ** 2.4;
}

export function calculateLuminance(
  red: number,
  green: number,
  blue: number,
): number {
  return (
    0.2126 * linearize(red) +
    0.7152 * linearize(green) +
    0.0722 * linearize(blue)
  );
}

export function detectPageIsDark(
  document: Document,
  view: Window | null = document.defaultView,
): boolean {
  if (!view) {
    return false;
  }

  let background: Rgba = {
    red: 255,
    green: 255,
    blue: 255,
    alpha: 1,
  };
  const layers = [document.documentElement, document.body].filter(
    (element): element is HTMLElement => element !== null,
  );

  for (const element of layers) {
    const color = parseColor(view.getComputedStyle(element).backgroundColor);
    if (color) {
      background = composite(color, background);
    }
  }

  return (
    calculateLuminance(background.red, background.green, background.blue) <
    DARK_PAGE_LUMINANCE_THRESHOLD
  );
}
