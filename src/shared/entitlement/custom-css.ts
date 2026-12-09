export const MAX_CUSTOM_CSS_BYTES = 12_000;

const blockedCssSyntax =
  /@import|url\s*\(|image-set\s*\(|expression\s*\(|behavior\s*:|-moz-binding|javascript\s*:|https?\s*:|<\/style|\\/i;

export function sanitizeCustomCss(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const css = value.replace(/\/\*[\s\S]*?\*\//g, "").trim();
  if (
    css.length === 0 ||
    new TextEncoder().encode(css).byteLength > MAX_CUSTOM_CSS_BYTES ||
    blockedCssSyntax.test(css)
  ) {
    return undefined;
  }
  return css;
}

export function validateCustomCss(value: string): string {
  if (value.length === 0) {
    return "";
  }
  const sanitized = sanitizeCustomCss(value);
  if (!sanitized) {
    throw new Error("Custom CSS is empty, unsafe, or exceeds the size limit.");
  }
  return sanitized;
}
