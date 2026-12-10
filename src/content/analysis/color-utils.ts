export interface Color {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

interface Hsl {
  hue: number;
  saturation: number;
  lightness: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function parseNumber(value: string, maximum: number): number | undefined {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  return clamp(
    value.trim().endsWith("%") ? (parsed / 100) * maximum : parsed,
    0,
    maximum,
  );
}

function parseSignedNumber(
  value: string,
  maximumMagnitude: number,
): number | undefined {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  const scaled = value.trim().endsWith("%")
    ? (parsed / 100) * maximumMagnitude
    : parsed;
  return clamp(scaled, -maximumMagnitude, maximumMagnitude);
}

function parseAlpha(value: string | undefined): number {
  if (value === undefined) {
    return 1;
  }
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) {
    return 1;
  }
  return clamp(value.trim().endsWith("%") ? parsed / 100 : parsed, 0, 1);
}

function colorParts(value: string): string[] {
  return value
    .trim()
    .replace(/,/g, " ")
    .replace("/", " / ")
    .split(/\s+/)
    .filter(Boolean);
}

function parseFunctionalParts(value: string): {
  channels: string[];
  alpha?: string;
} {
  const parts = colorParts(value);
  const slash = parts.indexOf("/");
  return {
    channels: slash < 0 ? parts : parts.slice(0, slash),
    alpha: slash < 0 ? parts[3] : parts[slash + 1],
  };
}

function parseHex(value: string): Color | undefined {
  const hex = value.match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i)?.[1];
  if (!hex) {
    return undefined;
  }
  const expanded =
    hex.length < 5
      ? [...hex].map((channel) => `${channel}${channel}`).join("")
      : hex;
  const channels = expanded.match(/.{2}/g);
  if (!channels || channels.length < 3) {
    return undefined;
  }
  return {
    red: Number.parseInt(channels[0]!, 16),
    green: Number.parseInt(channels[1]!, 16),
    blue: Number.parseInt(channels[2]!, 16),
    alpha: channels[3] ? Number.parseInt(channels[3], 16) / 255 : 1,
  };
}

function parseRgb(value: string): Color | undefined {
  const body = value.match(/^rgba?\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (channels.length < 3) {
    return undefined;
  }
  const [red, green, blue] = channels
    .slice(0, 3)
    .map((channel) => parseNumber(channel, 255));
  if (red === undefined || green === undefined || blue === undefined) {
    return undefined;
  }
  return { red, green, blue, alpha: parseAlpha(alpha) };
}

function parseHue(value: string): number | undefined {
  const number = Number.parseFloat(value);
  if (!Number.isFinite(number)) {
    return undefined;
  }
  const hue = value.endsWith("turn")
    ? number * 360
    : value.endsWith("rad")
      ? (number * 180) / Math.PI
      : value.endsWith("grad")
        ? number * 0.9
        : number;
  return ((hue % 360) + 360) % 360;
}

function hslToRgb({ hue, saturation, lightness }: Hsl): Omit<Color, "alpha"> {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs((section % 2) - 1));
  const offset = lightness - chroma / 2;
  const channels =
    section < 1
      ? [chroma, secondary, 0]
      : section < 2
        ? [secondary, chroma, 0]
        : section < 3
          ? [0, chroma, secondary]
          : section < 4
            ? [0, secondary, chroma]
            : section < 5
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];
  return {
    red: (channels[0]! + offset) * 255,
    green: (channels[1]! + offset) * 255,
    blue: (channels[2]! + offset) * 255,
  };
}

function rgbToHsl(color: Color): Hsl {
  const red = color.red / 255;
  const green = color.green / 255;
  const blue = color.blue / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  let hue = 0;
  const lightness = (maximum + minimum) / 2;
  let saturation = 0;

  if (delta > 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (maximum === red) {
      hue = ((green - blue) / delta) % 6;
    } else if (maximum === green) {
      hue = (blue - red) / delta + 2;
    } else {
      hue = (red - green) / delta + 4;
    }
    hue *= 60;
  }
  return { hue: (hue + 360) % 360, saturation, lightness };
}

export function getHslLightness(color: Color): number {
  return rgbToHsl(color).lightness;
}

export function adjustLightness(
  color: Color,
  lightness: number,
  saturationScale = 1,
): Color {
  const hsl = rgbToHsl(color);
  return {
    ...hslToRgb({
      ...hsl,
      saturation: clamp(hsl.saturation * saturationScale, 0, 1),
      lightness: clamp(lightness, 0, 1),
    }),
    alpha: color.alpha,
  };
}

function parseHsl(value: string): Color | undefined {
  const body = value.match(/^hsla?\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (
    channels.length < 3 ||
    !channels[1]!.endsWith("%") ||
    !channels[2]!.endsWith("%")
  ) {
    return undefined;
  }
  const hue = parseHue(channels[0]!);
  const saturation = parseNumber(channels[1]!, 1);
  const lightness = parseNumber(channels[2]!, 1);
  if (
    hue === undefined ||
    saturation === undefined ||
    lightness === undefined
  ) {
    return undefined;
  }
  return {
    ...hslToRgb({ hue, saturation, lightness }),
    alpha: parseAlpha(alpha),
  };
}

function decodeSrgb(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function encodeSrgb(channel: number): number {
  const clamped = clamp(channel, 0, 1);
  return clamped <= 0.0031308
    ? clamped * 12.92
    : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

function parseColorFunction(value: string): Color | undefined {
  const body = value.match(/^color\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  const space = channels.shift()?.toLowerCase();
  if (
    !space ||
    channels.length !== 3 ||
    channels.some((channel) => parseNumber(channel, 1) === undefined)
  ) {
    return undefined;
  }
  const values = channels.map((channel) => parseNumber(channel, 1)!);
  let encoded: number[];
  if (space === "srgb") {
    encoded = values;
  } else if (space === "srgb-linear") {
    encoded = values.map(encodeSrgb);
  } else if (space === "display-p3") {
    const [red, green, blue] = values.map(decodeSrgb);
    const x = 0.48657095 * red! + 0.26566769 * green! + 0.19821729 * blue!;
    const y = 0.22897456 * red! + 0.69173852 * green! + 0.07928691 * blue!;
    const z = 0.04511338 * green! + 1.04394437 * blue!;
    encoded = [
      3.24096994 * x - 1.53738318 * y - 0.49861076 * z,
      -0.96924364 * x + 1.8759675 * y + 0.04155506 * z,
      0.05563008 * x - 0.20397696 * y + 1.05697151 * z,
    ].map(encodeSrgb);
  } else {
    return undefined;
  }
  return {
    red: encoded[0]! * 255,
    green: encoded[1]! * 255,
    blue: encoded[2]! * 255,
    alpha: parseAlpha(alpha),
  };
}

function fromLinearRgb(
  red: number,
  green: number,
  blue: number,
  alpha: number,
): Color {
  return {
    red: encodeSrgb(red) * 255,
    green: encodeSrgb(green) * 255,
    blue: encodeSrgb(blue) * 255,
    alpha,
  };
}

function labToColor(
  lightness: number,
  a: number,
  b: number,
  alpha: number,
): Color {
  const delta = 6 / 29;
  const inverse = (value: number) =>
    value > delta ? value ** 3 : 3 * delta ** 2 * (value - 4 / 29);
  const fy = (lightness + 16) / 116;
  const x = 0.96422 * inverse(fy + a / 500);
  const y = inverse(fy);
  const z = 0.82521 * inverse(fy - b / 200);
  const d65X = 0.9555766 * x - 0.0230393 * y + 0.0631636 * z;
  const d65Y = -0.0282895 * x + 1.0099416 * y + 0.0210077 * z;
  const d65Z = 0.0122982 * x - 0.020483 * y + 1.3299098 * z;
  return fromLinearRgb(
    3.24096994 * d65X - 1.53738318 * d65Y - 0.49861076 * d65Z,
    -0.96924364 * d65X + 1.8759675 * d65Y + 0.04155506 * d65Z,
    0.05563008 * d65X - 0.20397696 * d65Y + 1.05697151 * d65Z,
    alpha,
  );
}

function parseLabFunction(value: string): Color | undefined {
  const body = value.match(/^lab\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (channels.length < 3) {
    return undefined;
  }
  const lightness = parseNumber(channels[0]!, 100);
  const a = parseSignedNumber(channels[1]!, 125);
  const b = parseSignedNumber(channels[2]!, 125);
  if (lightness === undefined || a === undefined || b === undefined) {
    return undefined;
  }
  return labToColor(lightness, a, b, parseAlpha(alpha));
}

function parseLchFunction(value: string): Color | undefined {
  const body = value.match(/^lch\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (channels.length < 3) {
    return undefined;
  }
  const lightness = parseNumber(channels[0]!, 100);
  const chroma = parseNumber(channels[1]!, 150);
  const hue = parseHue(channels[2]!);
  if (lightness === undefined || chroma === undefined || hue === undefined) {
    return undefined;
  }
  const radians = (hue * Math.PI) / 180;
  return labToColor(
    lightness,
    chroma * Math.cos(radians),
    chroma * Math.sin(radians),
    parseAlpha(alpha),
  );
}

function oklabToColor(
  lightness: number,
  a: number,
  b: number,
  alpha: number,
): Color {
  const lRoot = lightness + 0.3963377774 * a + 0.2158037573 * b;
  const mRoot = lightness - 0.1055613458 * a - 0.0638541728 * b;
  const sRoot = lightness - 0.0894841775 * a - 1.291485548 * b;
  const l = lRoot ** 3;
  const m = mRoot ** 3;
  const s = sRoot ** 3;
  return fromLinearRgb(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    alpha,
  );
}

function parseOklabFunction(value: string): Color | undefined {
  const body = value.match(/^oklab\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (channels.length < 3) {
    return undefined;
  }
  const lightness = parseNumber(channels[0]!, 1);
  const a = parseSignedNumber(channels[1]!, 0.4);
  const b = parseSignedNumber(channels[2]!, 0.4);
  if (lightness === undefined || a === undefined || b === undefined) {
    return undefined;
  }
  return oklabToColor(lightness, a, b, parseAlpha(alpha));
}

function parseOklchFunction(value: string): Color | undefined {
  const body = value.match(/^oklch\((.*)\)$/i)?.[1];
  if (!body) {
    return undefined;
  }
  const { channels, alpha } = parseFunctionalParts(body);
  if (channels.length < 3) {
    return undefined;
  }
  const lightness = parseNumber(channels[0]!, 1);
  const chroma = parseNumber(channels[1]!, 0.4);
  const hue = parseHue(channels[2]!);
  if (lightness === undefined || chroma === undefined || hue === undefined) {
    return undefined;
  }
  const radians = (hue * Math.PI) / 180;
  return oklabToColor(
    lightness,
    chroma * Math.cos(radians),
    chroma * Math.sin(radians),
    parseAlpha(alpha),
  );
}

export function parseCssColor(
  value: string | null | undefined,
): Color | undefined {
  if (!value) {
    return undefined;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "transparent") {
    return { red: 0, green: 0, blue: 0, alpha: 0 };
  }
  return (
    parseHex(normalized) ??
    parseRgb(normalized) ??
    parseHsl(normalized) ??
    parseColorFunction(normalized) ??
    parseLabFunction(normalized) ??
    parseLchFunction(normalized) ??
    parseOklabFunction(normalized) ??
    parseOklchFunction(normalized)
  );
}

export function composite(foreground: Color, background: Color): Color {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
  if (alpha <= 0) {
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

export function blend(
  foreground: Color,
  background: Color,
  opacity: number,
): Color {
  return composite(
    { ...foreground, alpha: foreground.alpha * opacity },
    background,
  );
}

export function toCssColor(color: Color): string {
  return `rgb(${Math.round(color.red)}, ${Math.round(color.green)}, ${Math.round(color.blue)})`;
}

export function relativeLuminance(color: Color): number {
  const red = decodeSrgb(color.red / 255);
  const green = decodeSrgb(color.green / 255);
  const blue = decodeSrgb(color.blue / 255);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrastRatio(first: Color, second: Color): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  return (
    (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05)
  );
}

export function mixColors(first: Color, second: Color, amount: number): Color {
  const ratio = clamp(amount, 0, 1);
  const toLinear = (channel: number) => decodeSrgb(channel / 255);
  const fromLinear = (channel: number) => encodeSrgb(channel) * 255;
  return {
    red: fromLinear(
      toLinear(first.red) +
        (toLinear(second.red) - toLinear(first.red)) * ratio,
    ),
    green: fromLinear(
      toLinear(first.green) +
        (toLinear(second.green) - toLinear(first.green)) * ratio,
    ),
    blue: fromLinear(
      toLinear(first.blue) +
        (toLinear(second.blue) - toLinear(first.blue)) * ratio,
    ),
    alpha: first.alpha + (second.alpha - first.alpha) * ratio,
  };
}

export function ensureContrast(
  foreground: Color,
  background: Color,
  minimumRatio: number,
): Color {
  const targetRatio = minimumRatio + 0.1;
  if (contrastRatio(foreground, background) >= targetRatio) {
    return { ...foreground, alpha: 1 };
  }
  const originalLightness = rgbToHsl(foreground).lightness;
  const targetLightness = relativeLuminance(background) > 0.45 ? 0 : 1;
  let low = 0;
  let high = 1;
  for (let attempt = 0; attempt < 18; attempt += 1) {
    const middle = (low + high) / 2;
    const candidateLightness =
      originalLightness + (targetLightness - originalLightness) * middle;
    if (
      contrastRatio(
        adjustLightness(foreground, candidateLightness),
        background,
      ) >= targetRatio
    ) {
      high = middle;
    } else {
      low = middle;
    }
  }
  return {
    ...adjustLightness(
      foreground,
      originalLightness + (targetLightness - originalLightness) * high,
    ),
    alpha: 1,
  };
}
