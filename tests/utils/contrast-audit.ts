export interface ContrastAuditResult {
  violations: Array<{
    label: string;
    contrast: number;
    minimum: number;
    kind: "text" | "icon" | "border";
    foreground?: string;
    background?: string;
    text?: string;
    roles?: string | null;
  }>;
  skippedBackgrounds: Array<{ label: string; backgroundImage: string }>;
}

export function auditVisibleContrast(): ContrastAuditResult {
  type Rgb = { red: number; green: number; blue: number; alpha: number };

  function parseColor(value: string): Rgb | undefined {
    const channels = value.match(/[\d.]+/g)?.map(Number);
    if (!channels || channels.length < 3) {
      return undefined;
    }
    return {
      red: channels[0]!,
      green: channels[1]!,
      blue: channels[2]!,
      alpha: channels[3] ?? 1,
    };
  }

  function composite(foreground: Rgb, background: Rgb): Rgb {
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

  function luminance(color: Rgb): number {
    const linear = (channel: number) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    };
    return (
      0.2126 * linear(color.red) +
      0.7152 * linear(color.green) +
      0.0722 * linear(color.blue)
    );
  }

  function ratio(first: Rgb, second: Rgb): number {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function elementsIn(root: Document | ShadowRoot): Element[] {
    const elements = Array.from(root.querySelectorAll("*"));
    return elements.flatMap((element) => [
      element,
      ...(element.shadowRoot ? elementsIn(element.shadowRoot) : []),
    ]);
  }

  function visible(element: Element): boolean {
    const style = getComputedStyle(element);
    return (
      element.getClientRects().length > 0 &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number.parseFloat(style.opacity || "1") > 0.05
    );
  }

  function backgroundFor(element: Element): {
    color: Rgb;
    image: string | undefined;
    opacity: number;
  } {
    const ancestors: Element[] = [];
    let current: Element | null = element;
    while (current) {
      ancestors.unshift(current);
      if (current.parentElement) {
        current = current.parentElement;
      } else {
        const root = current.getRootNode();
        current = root instanceof ShadowRoot ? root.host : null;
      }
    }
    let color: Rgb = { red: 255, green: 255, blue: 255, alpha: 1 };
    let opacity = 1;
    let image: string | undefined;
    for (const ancestor of ancestors) {
      const style = getComputedStyle(ancestor);
      opacity *= Math.min(
        1,
        Math.max(0, Number.parseFloat(style.opacity || "1")),
      );
      if (style.backgroundImage !== "none") {
        image = style.backgroundImage;
      }
      const background = parseColor(style.backgroundColor);
      if (background && background.alpha > 0) {
        background.alpha *= opacity;
        color = composite(background, color);
      }
    }
    return { color, image, opacity };
  }

  function label(element: Element): string {
    const id = element.id ? `#${element.id}` : "";
    const classes =
      typeof element.className === "string" && element.className.trim()
        ? `.${element.className.trim().split(/\s+/).slice(0, 2).join(".")}`
        : "";
    return `${element.tagName.toLowerCase()}${id}${classes}`;
  }

  const violations: ContrastAuditResult["violations"] = [];
  const skippedBackgrounds: ContrastAuditResult["skippedBackgrounds"] = [];
  const elements = elementsIn(document);
  for (const element of elements) {
    if (!visible(element)) {
      continue;
    }

    const computed = getComputedStyle(element);
    const background = backgroundFor(element);
    const tag = element.tagName.toLowerCase();
    const directText = Array.from(element.childNodes).some(
      (node) =>
        node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()),
    );
    const placeholder =
      (tag === "input" || tag === "textarea") &&
      element.hasAttribute("placeholder") &&
      !(element as HTMLInputElement | HTMLTextAreaElement).value;
    const controlText = tag === "select";
    if (directText || placeholder || controlText) {
      if (background.image) {
        skippedBackgrounds.push({
          label: label(element),
          backgroundImage: background.image,
        });
      } else {
        const textStyle = placeholder
          ? getComputedStyle(element, "::placeholder")
          : computed;
        const text = parseColor(textStyle.color);
        if (text) {
          text.alpha *= background.opacity;
          const effectiveText = composite(text, background.color);
          const size = Number.parseFloat(computed.fontSize);
          const weight = Number.parseInt(computed.fontWeight, 10);
          const minimum =
            size >= 24 || (size >= 18.66 && weight >= 700) ? 3 : 4.5;
          const contrast = ratio(effectiveText, background.color);
          if (contrast < minimum) {
            violations.push({
              label: label(element),
              contrast,
              minimum,
              kind: "text",
              foreground: textStyle.color,
              background: `rgb(${Math.round(background.color.red)}, ${Math.round(background.color.green)}, ${Math.round(background.color.blue)})`,
              text: element.textContent?.trim().slice(0, 40),
            });
          }
        }
      }
    }

    if (tag === "svg" && !element.hasAttribute("aria-hidden")) {
      const fill = parseColor(computed.fill);
      if (fill && fill.alpha > 0) {
        const contrast = ratio(
          composite(fill, background.color),
          background.color,
        );
        if (contrast < 3) {
          violations.push({
            label: label(element),
            contrast,
            minimum: 3,
            kind: "icon",
          });
        }
      }
    }

    const parentBackground = element.parentElement
      ? backgroundFor(element.parentElement).color
      : background.color;
    for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
      const width = Number.parseFloat(computed[`border${side}Width`]);
      if (width <= 0 || computed[`border${side}Style`] === "none") {
        continue;
      }
      const border = parseColor(computed[`border${side}Color`]);
      if (!border || border.alpha === 0) {
        continue;
      }
      const contrast = Math.min(
        ratio(composite(border, background.color), background.color),
        ratio(composite(border, parentBackground), parentBackground),
      );
      if (contrast < 3) {
        violations.push({
          label: `${label(element)} border-${side.toLowerCase()}`,
          contrast,
          minimum: 3,
          kind: "border",
          foreground: computed[`border${side}Color`],
          roles: element.getAttribute("data-webpage-bulb-analysis"),
          background: `rgb(${Math.round(background.color.red)}, ${Math.round(background.color.green)}, ${Math.round(background.color.blue)}) / rgb(${Math.round(parentBackground.red)}, ${Math.round(parentBackground.green)}, ${Math.round(parentBackground.blue)})`,
        });
        break;
      }
    }
  }
  return { violations, skippedBackgrounds };
}
