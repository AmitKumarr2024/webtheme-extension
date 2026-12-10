import { FILTER_STYLE_ID } from "@shared/constants";
import type { ThemeConfig } from "@shared/types";
import type { ThemeEngine } from "./types";
import { generateYouTubeCss, isYouTubeHost } from "../compatibility/youtube";
import { PageAnalyzer } from "../analysis/page-analyzer";
import { detectPageIsDark } from "./detection";
import {
  generateAdaptiveThemeCss,
  generateConservativeThemeCss,
  generateThemeMap,
} from "../analysis/theme-map";
import type {
  AnalysisCategory,
  AnalysisRunMode,
  ElementDebugReport,
  PageAnalysisSnapshot,
  ThemeMap,
} from "../analysis/types";
import type { ThemeStatusState } from "@shared/theme-status";

const SHADOW_FILTER_STYLE_ATTRIBUTE = "data-webpage-bulb-shadow-style";

type AnalysisListener = (snapshot: PageAnalysisSnapshot) => void;

function getDiagnosticColors(
  report: ElementDebugReport,
  theme: ThemeMap,
): Pick<ElementDebugReport, "selectedThemeBackground" | "selectedThemeText"> {
  if (report.action === "preserve") {
    return { selectedThemeBackground: null, selectedThemeText: null };
  }
  const categories = new Set<AnalysisCategory>(report.detectedCategories);
  const selectedThemeBackground = categories.has("main-background")
    ? theme.background
    : categories.has("secondary-background")
      ? theme.secondaryBackground
      : categories.has("surface")
        ? categories.has("elevated")
          ? theme.elevatedSurface
          : theme.surface
        : categories.has("input")
          ? theme.inputBackground
          : categories.has("button") && categories.has("accent")
            ? report.originalBackground
            : categories.has("button")
              ? theme.surface
              : null;
  const selectedThemeText = categories.has("link")
    ? theme.link
    : categories.has("button") && categories.has("accent")
      ? report.accentText === "light"
        ? "#ffffff"
        : "#000000"
      : categories.has("primary-text") ||
          categories.has("heading") ||
          categories.has("button") ||
          categories.has("input") ||
          categories.has("icon")
        ? theme.primaryText
        : categories.has("secondary-text")
          ? theme.secondaryText
          : null;
  return { selectedThemeBackground, selectedThemeText };
}

export class FilterEngine implements ThemeEngine {
  private config: ThemeConfig | undefined;
  private mediaQuery: MediaQueryList | undefined;
  private waitingForDomContentLoaded = false;
  private styleElement: HTMLStyleElement | undefined;
  private readonly shadowStyleElements = new Map<
    ShadowRoot,
    HTMLStyleElement
  >();
  private youtubeNativeDark: boolean | undefined;
  private youtubeDesiredDark: boolean | undefined;
  private youtubeThemeObserver: MutationObserver | undefined;
  private automaticAnalysisActive = false;
  private readonly analyzer: PageAnalyzer;
  private readonly analysisListeners = new Set<AnalysisListener>();
  private themeApplied = false;
  private applicationError = false;
  private nativePageIsDark: boolean | undefined;

  private readonly onMediaChange = (): void => {
    this.render();
  };

  private readonly onDomContentLoaded = (): void => {
    this.waitingForDomContentLoaded = false;
    this.captureNativeDarkState();
    if (this.shouldRunAutomaticAnalysis()) {
      this.startAutomaticAnalysis();
    }
    this.render();
  };

  constructor(
    private readonly document: Document,
    private readonly view: Window,
  ) {
    this.analyzer = new PageAnalyzer(document, view);
    this.analyzer.subscribe((summary) => {
      if (summary.status === "ready") {
        this.render();
      }
      this.publishAnalysis();
    });
  }

  apply(config: ThemeConfig): void {
    this.config = config;
    this.captureNativeDarkState();
    this.configureMediaListener();
    if (this.shouldRunAutomaticAnalysis()) {
      if (this.document.body) {
        this.startAutomaticAnalysis();
      }
    } else {
      this.stopAutomaticAnalysis();
    }
    this.render();
  }

  update(config: ThemeConfig): void {
    this.apply(config);
  }

  remove(): void {
    this.config = undefined;
    this.stopAutomaticAnalysis();
    this.removeMediaListener();
    this.removeDomContentLoadedListener();
    this.analyzer.dispose();
    this.analysisListeners.clear();
    this.removeStyle();
    this.themeApplied = false;
  }

  getAnalysisSnapshot(): PageAnalysisSnapshot {
    const summary = this.analyzer.getSnapshot();
    const config = this.config;
    const themeMap =
      config && config.mode !== "off" && summary.status !== "idle"
        ? generateThemeMap(summary, config, this.mediaQuery?.matches ?? false)
        : null;
    const diagnostics = themeMap
      ? summary.diagnostics.map((report) => ({
          ...report,
          ...getDiagnosticColors(report, themeMap),
        }))
      : summary.diagnostics;
    return {
      ...summary,
      diagnostics,
      themeMap,
      themeApplied: this.themeApplied,
    };
  }

  getApplicationStatus(): ThemeStatusState {
    if (!this.config) {
      return "analyzing";
    }
    if (this.config.mode === "off") {
      return detectPageIsDark(this.document) ? "already-dark" : "disabled";
    }
    if (this.isDarkAppearanceRequested() && this.nativePageIsDark) {
      return "already-dark";
    }
    if (this.applicationError) {
      return "error";
    }
    if (!this.themeApplied) {
      return "analyzing";
    }
    const isDark =
      this.config.mode === "dark" ||
      (this.config.mode === "auto" && (this.mediaQuery?.matches ?? false));
    return isDark ? "dark-active" : "light-active";
  }

  subscribeAnalysis(listener: AnalysisListener): () => void {
    this.analysisListeners.add(listener);
    return () => this.analysisListeners.delete(listener);
  }

  runAnalysis(mode: AnalysisRunMode): void {
    if (mode === "deep") {
      this.analyzer.runDeep();
    } else {
      this.analyzer.runQuick();
    }
  }

  setAdaptiveAnalysis(enabled: boolean): void {
    this.analyzer.setAdaptive(enabled);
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
    try {
      this.renderCurrentTheme();
    } catch (error) {
      this.themeApplied = false;
      this.applicationError = true;
      console.error("Webpage Bulb failed to apply the page appearance.", error);
      this.publishAnalysis();
    }
  }

  private renderCurrentTheme(): void {
    this.applicationError = false;
    const config = this.config;
    if (!config || config.mode === "off") {
      this.stopAutomaticAnalysis();
      this.removeDomContentLoadedListener();
      this.analyzer.setRolesActive(false);
      if (this.analyzer.getSnapshot().adaptive) {
        this.analyzer.setAdaptive(false);
      }
      this.restoreYouTubeTheme();
      this.removeStyle();
      this.themeApplied = false;
      this.publishAnalysis();
      return;
    }

    if (
      this.document.readyState === "loading" &&
      !this.waitingForDomContentLoaded
    ) {
      this.waitingForDomContentLoaded = true;
      this.document.addEventListener(
        "DOMContentLoaded",
        this.onDomContentLoaded,
        { once: true },
      );
    }

    if (this.isDarkAppearanceRequested()) {
      this.captureNativeDarkState();
      if (this.nativePageIsDark === undefined && !this.document.body) {
        this.themeApplied = false;
        return;
      }
      if (this.nativePageIsDark) {
        this.stopAutomaticAnalysis();
        this.removeDomContentLoadedListener();
        this.analyzer.setRolesActive(false);
        this.removeStyle();
        this.themeApplied = false;
        this.publishAnalysis();
        return;
      }
    }

    if (isYouTubeHost(this.view.location.hostname)) {
      this.stopAutomaticAnalysis();
      this.removeDomContentLoadedListener();
      this.analyzer.setRolesActive(false);
      this.applyYouTubeTheme(config);
      const css = generateYouTubeCss(config, this.mediaQuery?.matches ?? false);
      this.themeApplied =
        this.setStyle(css) &&
        this.document.documentElement.hasAttribute("dark") ===
          (this.youtubeDesiredDark ?? false);
      this.applicationError = !this.themeApplied;
      this.publishAnalysis();
      return;
    }

    const analysis = this.analyzer.getSnapshot();
    if (this.isAdaptiveAnalysisReady(analysis)) {
      this.analyzer.setRolesActive(true);
      const map = generateThemeMap(
        analysis,
        config,
        this.mediaQuery?.matches ?? false,
      );
      this.themeApplied = this.setStyle(
        `${generateAdaptiveThemeCss(map)}\n${this.analyzer.getSurfaceThemeCss(map)}`,
        this.analyzer.getOpenShadowRoots(),
      );
      this.applicationError = !this.themeApplied;
      this.publishAnalysis();
      return;
    }

    this.analyzer.setRolesActive(false);
    const map = generateThemeMap(
      analysis,
      config,
      this.mediaQuery?.matches ?? false,
    );
    this.themeApplied = this.setStyle(generateConservativeThemeCss(map));
    this.applicationError = !this.themeApplied;
    this.publishAnalysis();
  }

  private isAdaptiveAnalysisReady(
    analysis: ReturnType<PageAnalyzer["getSnapshot"]>,
  ): boolean {
    const textCount =
      analysis.categoryCounts["primary-text"] +
      analysis.categoryCounts["heading"] +
      analysis.categoryCounts.link;
    return (
      analysis.status === "ready" &&
      analysis.confidence >= 38 &&
      analysis.categoryCounts["main-background"] > 0 &&
      textCount > 0
    );
  }

  private captureNativeDarkState(): void {
    if (
      this.nativePageIsDark === undefined &&
      (this.document.body || this.document.readyState !== "loading")
    ) {
      this.nativePageIsDark = detectPageIsDark(this.document);
    }
  }

  private isDarkAppearanceRequested(): boolean {
    return (
      this.config?.mode === "dark" ||
      (this.config?.mode === "auto" && (this.mediaQuery?.matches ?? false))
    );
  }

  private shouldRunAutomaticAnalysis(): boolean {
    return (
      Boolean(this.config) &&
      this.config?.mode !== "off" &&
      !isYouTubeHost(this.view.location.hostname) &&
      !(this.isDarkAppearanceRequested() && this.nativePageIsDark)
    );
  }

  private startAutomaticAnalysis(): void {
    if (this.automaticAnalysisActive || !this.document.body) {
      return;
    }
    this.automaticAnalysisActive = true;
    this.analyzer.setAdaptive(true);
    this.analyzer.runQuick();
    this.analyzer.runDeep();
  }

  private stopAutomaticAnalysis(): void {
    if (!this.automaticAnalysisActive) {
      this.analyzer.cancelPendingDeepScan();
      this.analyzer.setAdaptive(false);
      return;
    }
    this.automaticAnalysisActive = false;
    this.analyzer.cancelPendingDeepScan();
    this.analyzer.setAdaptive(false);
  }

  private publishAnalysis(): void {
    const snapshot = this.getAnalysisSnapshot();
    for (const listener of this.analysisListeners) {
      listener(snapshot);
    }
  }

  private applyYouTubeTheme(config: ThemeConfig): void {
    const root = this.document.documentElement;
    if (!root) {
      return;
    }

    if (this.youtubeNativeDark === undefined) {
      this.youtubeNativeDark = root.hasAttribute("dark");
    }

    this.youtubeDesiredDark =
      config.mode === "dark" ||
      (config.mode === "auto" && (this.mediaQuery?.matches ?? false));
    this.setYouTubeDarkAttribute(root);

    const MutationObserverConstructor =
      this.document.defaultView?.MutationObserver;
    if (!this.youtubeThemeObserver && MutationObserverConstructor) {
      const observer = new MutationObserverConstructor(() => {
        this.setYouTubeDarkAttribute(root);
      });
      observer.observe(root, {
        attributes: true,
        attributeFilter: ["dark"],
      });
      this.youtubeThemeObserver = observer;
    }
  }

  private setYouTubeDarkAttribute(root: HTMLElement): void {
    if (this.youtubeDesiredDark !== undefined) {
      root.toggleAttribute("dark", this.youtubeDesiredDark);
    }
  }

  private restoreYouTubeTheme(): void {
    this.youtubeThemeObserver?.disconnect();
    this.youtubeThemeObserver = undefined;
    this.youtubeDesiredDark = undefined;

    if (this.youtubeNativeDark !== undefined) {
      this.document.documentElement?.toggleAttribute(
        "dark",
        this.youtubeNativeDark,
      );
      this.youtubeNativeDark = undefined;
    }
  }

  private setStyle(css: string, shadowRoots: ShadowRoot[] = []): boolean {
    if (css) {
      const style = this.ensureStyle();
      if (!style) {
        return false;
      }
      if (style && style.textContent !== css) {
        style.textContent = css;
      }
      this.updateShadowStyles(css, shadowRoots);
      return (
        style.isConnected &&
        style.textContent === css &&
        style.sheet !== null &&
        style.sheet.cssRules.length > 0
      );
    } else {
      this.removeStyle();
      return false;
    }
  }

  private updateShadowStyles(css: string, roots: ShadowRoot[]): void {
    const activeRoots = new Set(roots);
    for (const [root, style] of this.shadowStyleElements) {
      if (!activeRoots.has(root)) {
        style.remove();
        this.shadowStyleElements.delete(root);
      }
    }

    for (const root of activeRoots) {
      let style = this.shadowStyleElements.get(root);
      if (!style?.isConnected) {
        style = this.document.createElement("style");
        style.setAttribute(SHADOW_FILTER_STYLE_ATTRIBUTE, "analysis");
        root.append(style);
        this.shadowStyleElements.set(root, style);
      }
      if (style.textContent !== css) {
        style.textContent = css;
      }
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
    for (const style of this.shadowStyleElements.values()) {
      style.remove();
    }
    this.shadowStyleElements.clear();
  }
}
