import { FILTER_STYLE_ID } from "@shared/constants";
import type { ThemeConfig } from "@shared/types";
import type { ThemeEngine } from "./types";
import { detectPageIsDark } from "./detection";

function clampPercentage(
  value: number,
  minimum: number,
  maximum: number,
): number {
  return Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : 100;
}

function inversePercentage(value: number): string {
  return (10000 / value).toFixed(2);
}

export function generateFilterCss(
  config: ThemeConfig,
  pageIsDark: boolean,
  prefersDark: boolean,
): string {
  const mode =
    config.mode === "auto" ? (prefersDark ? "dark" : "light") : config.mode;
  const isSepia = mode === "sepia";
  const shouldInvert =
    (mode === "dark" && !pageIsDark) || (mode === "light" && pageIsDark);

  if (!shouldInvert && !isSepia) {
    return "";
  }

  const brightness = clampPercentage(config.brightness, 30, 150);
  const contrast = clampPercentage(config.contrast, 50, 150);
  const inverseBrightness = inversePercentage(brightness);
  const inverseContrast = inversePercentage(contrast);
  const warmth = clampPercentage(config.warmth ?? 0, 0, 100);

  if (isSepia) {
    return `html {
  filter: sepia(${warmth}%) brightness(${brightness}%) contrast(${contrast}%) !important;
}`;
  }

  return `html {
  filter: invert(1) hue-rotate(180deg) sepia(${warmth}%) brightness(${brightness}%) contrast(${contrast}%) !important;
}

img, video, canvas, [style*="background-image"] {
  filter: contrast(${inverseContrast}%) brightness(${inverseBrightness}%) hue-rotate(180deg) invert(1) !important;
}`;
}

export class FilterEngine implements ThemeEngine {
  private config: ThemeConfig | undefined;
  private mediaQuery: MediaQueryList | undefined;
  private waitingForDomContentLoaded = false;
  private styleElement: HTMLStyleElement | undefined;

  private readonly onMediaChange = (): void => {
    this.render();
  };

  private readonly onDomContentLoaded = (): void => {
    this.waitingForDomContentLoaded = false;
    this.render();
  };

  constructor(
    private readonly document: Document,
    private readonly view: Window,
  ) {}

  apply(config: ThemeConfig): void {
    this.config = config;
    this.configureMediaListener();
    this.render();
  }

  update(config: ThemeConfig): void {
    this.apply(config);
  }

  remove(): void {
    this.config = undefined;
    this.removeMediaListener();
    this.removeDomContentLoadedListener();
    this.removeStyle();
  }

  private configureMediaListener(): void {
    if (this.config?.mode === "auto") {
      if (!this.mediaQuery && typeof this.view.matchMedia === "function") {
        this.mediaQuery = this.view.matchMedia("(prefers-color-scheme: dark)");
        this.mediaQuery.addEventListener("change", this.onMediaChange);
      }
      return;
    }
    this.removeMediaListener();
  }

  private removeMediaListener(): void {
    this.mediaQuery?.removeEventListener("change", this.onMediaChange);
    this.mediaQuery = undefined;
  }

  private removeDomContentLoadedListener(): void {
    if (this.waitingForDomContentLoaded) {
      this.document.removeEventListener(
        "DOMContentLoaded",
        this.onDomContentLoaded,
      );
      this.waitingForDomContentLoaded = false;
    }
  }

  private render(): void {
    const config = this.config;
    if (!config || config.mode === "off") {
      this.removeDomContentLoadedListener();
      this.removeStyle();
      return;
    }

    if (this.document.readyState === "loading") {
      const prefersDark = this.mediaQuery?.matches ?? false;
      const mayApplyDarkEarly =
        config.mode === "dark" || (config.mode === "auto" && prefersDark);
      if (mayApplyDarkEarly) {
        const earlyCss = generateFilterCss(config, false, prefersDark);
        if (earlyCss) {
          const style = this.ensureStyle();
          if (style) {
            style.textContent = earlyCss;
          }
        }
      } else {
        this.removeStyle();
      }

      if (!this.waitingForDomContentLoaded) {
        this.waitingForDomContentLoaded = true;
        this.document.addEventListener(
          "DOMContentLoaded",
          this.onDomContentLoaded,
          { once: true },
        );
      }
      return;
    }

    this.removeDomContentLoadedListener();
    const css = generateFilterCss(
      config,
      detectPageIsDark(this.document, this.view),
      this.mediaQuery?.matches ?? false,
    );

    if (css) {
      const style = this.ensureStyle();
      if (style) {
        style.textContent = css;
      }
    } else {
      this.removeStyle();
    }
  }

  private ensureStyle(): HTMLStyleElement | undefined {
    if (this.styleElement?.isConnected) {
      return this.styleElement;
    }

    const root = this.document.documentElement;
    if (!root) {
      return undefined;
    }

    const existing = this.document.getElementById(FILTER_STYLE_ID);
    if (existing?.tagName.toLowerCase() === "style") {
      this.styleElement = existing as HTMLStyleElement;
    } else {
      this.styleElement = this.document.createElement("style");
      this.styleElement.id = FILTER_STYLE_ID;
      root.append(this.styleElement);
    }
    return this.styleElement;
  }

  private removeStyle(): void {
    this.styleElement?.remove();
    this.styleElement = undefined;
  }
}
