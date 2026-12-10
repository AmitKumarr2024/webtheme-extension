import type { PageAnalysisSummary } from "./types";
import {
  PAGE_ROLE_ATTRIBUTE,
  emptyCategoryCounts,
  type AnalysisCategory,
  type ElementDebugReport,
  type AnalysisMetrics,
  type AnalysisRunMode,
  type ThemeMap,
} from "./types";
import {
  adjustLightness,
  blend,
  composite,
  contrastRatio,
  ensureContrast,
  getHslLightness,
  parseCssColor,
  toCssColor,
  type Color,
} from "./color-utils";

const QUICK_LIMIT = 180;
const DEEP_LIMIT = 5000;
const DEEP_BATCH_SIZE = 40;
const ADAPTIVE_BATCH_SIZE = 120;
const MAX_TRACKED_ELEMENTS = 5200;
const MAX_QUEUED_ROOTS = 160;
const MAX_OPEN_SHADOW_ROOTS = 64;
const TEXT_TAGS = new Set([
  "p",
  "span",
  "li",
  "td",
  "th",
  "label",
  "blockquote",
  "dd",
  "dt",
  "figcaption",
  "summary",
  "legend",
  "small",
  "strong",
  "em",
  "code",
]);
const SKIPPED_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "head",
  "meta",
  "link",
  "source",
  "track",
]);
const THEMEABLE_CATEGORIES = new Set<AnalysisCategory>([
  "main-background",
  "secondary-background",
  "surface",
  "elevated",
  "primary-text",
  "secondary-text",
  "heading",
  "link",
  "button",
  "input",
  "border",
  "divider",
  "icon",
]);

interface ElementAnalysis {
  element: Element;
  categories: AnalysisCategory[];
  backgroundColor: string;
  effectiveBackground: string | null;
  textColor: string;
  effectiveText: string | null;
  linkColor: string | null;
  hasGradient: boolean;
  hasBackgroundImage: boolean;
  hasPseudoPaint: boolean;
  typography: boolean;
  svg: boolean;
  hasOpenShadowRoot: boolean;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  opacity: string;
  headingLevel: string | null;
  hasBorder: boolean;
  borderColor: string;
  outlineColor: string;
  hasOutline: boolean;
  hasShadow: boolean;
  hasTextShadow: boolean;
  hasContrastFailure: boolean;
  customPropertySamples: number;
  backgroundImage: string;
  svgFill: string;
  svgStroke: string;
  controlAppearance: string;
  confidence: number;
  reason: string;
  action: "recolor" | "preserve";
  accentText: "light" | "dark" | null;
}

interface ScanSession {
  walkers: TreeWalker[];
  walkerIndex: number;
  seen: Set<Element>;
  seenShadowRoots: Set<ShadowRoot>;
  shadowRoots: Set<ShadowRoot>;
  records: Map<Element, ElementAnalysis>;
  inspected: number;
  openShadowRoots: number;
  skipKnown: boolean;
  inspectEffects: boolean;
  styleCache: Map<Element, CSSStyleDeclaration>;
}

interface RoleMarker {
  previous: string | null;
  applied: string;
}

interface ScheduledTask {
  id: number;
  kind: "frame" | "idle" | "timer";
}

interface IdleDeadlineLike {
  didTimeout: boolean;
  timeRemaining(): number;
}

type Listener = (summary: PageAnalysisSummary) => void;

function getStyle(
  element: Element,
  view: Window,
  cache: Map<Element, CSSStyleDeclaration>,
): CSSStyleDeclaration {
  let style = cache.get(element);
  if (!style) {
    style = view.getComputedStyle(element);
    cache.set(element, style);
  }
  return style;
}

function getAncestorChain(element: Element): Element[] {
  const chain: Element[] = [];
  let current: Element | null = element;
  while (current) {
    chain.push(current);
    if (current.parentElement) {
      current = current.parentElement;
      continue;
    }
    const root = current.getRootNode();
    current =
      root.nodeType === 11 && "host" in root ? (root as ShadowRoot).host : null;
  }
  return chain.reverse();
}

function opacityOf(style: CSSStyleDeclaration): number {
  const opacity = Number.parseFloat(style.opacity);
  return Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 1;
}

function getEffectiveBackground(
  element: Element,
  view: Window,
  cache: Map<Element, CSSStyleDeclaration>,
): Color {
  let background: Color = {
    red: 255,
    green: 255,
    blue: 255,
    alpha: 1,
  };
  let opacity = 1;
  for (const ancestor of getAncestorChain(element)) {
    const style = getStyle(ancestor, view, cache);
    opacity *= opacityOf(style);
    const color = parseCssColor(style.backgroundColor);
    if (color && color.alpha > 0) {
      background = blend(color, background, opacity);
    }
  }
  return background;
}

function getCumulativeOpacity(
  element: Element,
  view: Window,
  cache: Map<Element, CSSStyleDeclaration>,
): number {
  return getAncestorChain(element).reduce(
    (opacity, ancestor) => opacity * opacityOf(getStyle(ancestor, view, cache)),
    1,
  );
}

function isTransparent(color: string): boolean {
  const parsed = parseCssColor(color);
  return !parsed || parsed.alpha === 0;
}

function isAccentColor(color: string): boolean {
  const parsed = parseCssColor(color);
  if (!parsed) {
    return false;
  }
  const maximum = Math.max(parsed.red, parsed.green, parsed.blue);
  const minimum = Math.min(parsed.red, parsed.green, parsed.blue);
  const saturation = maximum === 0 ? 0 : (maximum - minimum) / maximum;
  return saturation >= 0.28 && parsed.alpha >= 0.6;
}

function hasPseudoPaint(element: Element, view: Window): boolean {
  if (view.navigator.userAgent.toLowerCase().includes("jsdom")) {
    return false;
  }
  return ["::before", "::after"].some((pseudo) => {
    const style = view.getComputedStyle(element, pseudo);
    const hasContent =
      style.content !== "none" &&
      style.content !== "normal" &&
      style.content !== "";
    return (
      hasContent &&
      (!isTransparent(style.backgroundColor) ||
        style.backgroundImage !== "none" ||
        (style.borderStyle !== "none" &&
          Number.parseFloat(style.borderWidth) > 0))
    );
  });
}

function hasColorCustomProperties(style: CSSStyleDeclaration): number {
  let samples = 0;
  for (let index = 0; index < style.length && samples < 8; index += 1) {
    const name = style.item(index);
    if (name.startsWith("--") && parseCssColor(style.getPropertyValue(name))) {
      samples += 1;
    }
  }
  return samples;
}

function hasDirectText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean(node.textContent?.trim()),
  );
}

function isBrandLike(semantic: string): boolean {
  return /(?:^|[\s_-])(logo|wordmark|brand|brandmark)(?:$|[\s_-])/.test(
    semantic,
  );
}

function classifyElement(
  element: Element,
  view: Window,
  styleCache: Map<Element, CSSStyleDeclaration>,
  inspectEffects: boolean,
): ElementAnalysis | undefined {
  const tag = element.tagName.toLowerCase();
  if (SKIPPED_TAGS.has(tag)) {
    return undefined;
  }

  const style = getStyle(element, view, styleCache);
  const opacity = getCumulativeOpacity(element, view, styleCache);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    opacity < 0.05 ||
    element.hasAttribute("hidden")
  ) {
    return undefined;
  }

  const role = element.getAttribute("role")?.toLowerCase() ?? "";
  const semantic = [
    tag,
    role,
    element.id,
    element.getAttribute("class"),
    element.getAttribute("aria-label"),
    element.getAttribute("alt"),
    element.getAttribute("title"),
    element.getAttribute("name"),
    element.getAttribute("type"),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const categories = new Set<AnalysisCategory>();
  const reasons: string[] = [];
  const isLink = tag === "a" || role === "link";
  const isButton =
    tag === "button" ||
    tag === "summary" ||
    role === "button" ||
    role === "menuitem";
  const isInput =
    ["input", "textarea", "select", "option"].includes(tag) ||
    [
      "textbox",
      "searchbox",
      "combobox",
      "checkbox",
      "radio",
      "switch",
    ].includes(role);
  const parsedBackground = parseCssColor(style.backgroundColor);
  const hasGradient = style.backgroundImage.includes("gradient");
  const hasBackgroundImage =
    style.backgroundImage !== "none" && style.backgroundImage !== "";
  const hasBackground =
    Boolean(parsedBackground && parsedBackground.alpha > 0) ||
    hasBackgroundImage;
  const hasBorder =
    style.borderStyle !== "none" &&
    Number.parseFloat(style.borderWidth) > 0 &&
    !isTransparent(style.borderColor);
  const hasOutline =
    style.outlineStyle !== "none" &&
    Number.parseFloat(style.outlineWidth) > 0 &&
    !isTransparent(style.outlineColor);
  const effectiveBackground = getEffectiveBackground(element, view, styleCache);
  const effectiveTextColor = parseCssColor(style.color);
  const effectiveText = effectiveTextColor
    ? toCssColor(blend(effectiveTextColor, effectiveBackground, opacity))
    : null;
  const parentBackground = element.parentElement
    ? getEffectiveBackground(element.parentElement, view, styleCache)
    : effectiveBackground;
  const effectiveTextColorForContrast = effectiveText
    ? parseCssColor(effectiveText)
    : undefined;
  const contrast =
    effectiveTextColorForContrast &&
    contrastRatio(effectiveTextColorForContrast, effectiveBackground);
  const surfaceContrast = contrastRatio(effectiveBackground, parentBackground);
  const pseudoPaint =
    inspectEffects &&
    (hasBackground ||
      hasBorder ||
      isButton ||
      isInput ||
      role === "main" ||
      role === "dialog") &&
    hasPseudoPaint(element, view);
  const hasShadow = inspectEffects && style.boxShadow !== "none";
  const hasTextShadow = inspectEffects && style.textShadow !== "none";
  const explicitBrand = isBrandLike(semantic);
  const isSvg = tag === "svg";
  const svgFill = isSvg ? style.fill : "";
  const svgStroke = isSvg ? style.stroke : "";
  const isAccent =
    isAccentColor(style.backgroundColor) ||
    (isSvg &&
      (isAccentColor(svgFill) ||
        isAccentColor(svgStroke) ||
        isAccentColor(style.color)));
  const backgroundUnavailable =
    hasGradient ||
    (hasBackgroundImage && !hasGradient) ||
    (pseudoPaint && !hasBackground);
  let confidence = 0.32;
  let action: ElementAnalysis["action"] = "preserve";

  if (
    element.getAttribute("aria-hidden") === "true" ||
    role === "presentation" ||
    role === "none"
  ) {
    categories.add("decorative");
    reasons.push("decorative semantics mark the element as non-content");
    confidence = 0.98;
  } else if (explicitBrand) {
    categories.add("logo");
    reasons.push("logo or brand semantics protect original colors");
    confidence = 0.99;
  } else if (tag === "video" || tag === "audio") {
    categories.add("video");
    reasons.push("media element is protected from recoloring");
    confidence = 0.99;
  } else if (
    tag === "img" ||
    tag === "picture" ||
    tag === "canvas" ||
    tag === "iframe"
  ) {
    categories.add("image");
    reasons.push("image, canvas, or embedded content is protected");
    confidence = 0.99;
  } else {
    const isRoot = tag === "html" || tag === "body";
    const isMain = tag === "main" || role === "main";
    const isSecondary =
      tag === "header" ||
      tag === "nav" ||
      tag === "footer" ||
      tag === "aside" ||
      role === "banner" ||
      role === "navigation" ||
      role === "complementary";
    if (isRoot || (isMain && !backgroundUnavailable)) {
      categories.add("main-background");
      reasons.push(
        isRoot ? "document root background" : "main content landmark",
      );
      confidence = isRoot ? 0.96 : 0.9;
    } else if (isSecondary && hasBackground && !backgroundUnavailable) {
      categories.add("secondary-background");
      reasons.push("landmark has a visible background surface");
      confidence = 0.84;
    }

    const cardSemantic =
      /\b(card|panel|surface|tile|dialog|popover|modal)\b/.test(semantic);
    const shapedSurface =
      style.borderRadius !== "0px" || hasShadow || (hasBorder && hasBackground);
    const hasTextSurface =
      hasBackground &&
      (hasDirectText(element) || element.childElementCount > 0) &&
      Boolean(parsedBackground && parsedBackground.alpha > 0);
    const isSurfaceCandidate =
      cardSemantic ||
      tag === "dialog" ||
      (tag === "article" && shapedSurface) ||
      hasTextSurface ||
      (hasBackground && shapedSurface && surfaceContrast >= 1.08);
    if (
      !isRoot &&
      !isMain &&
      !isSecondary &&
      !isLink &&
      !isButton &&
      !isInput &&
      !backgroundUnavailable &&
      hasBackground &&
      isSurfaceCandidate
    ) {
      categories.add("surface");
      if (/\b(dialog|popover|modal|menu)\b/.test(semantic)) {
        categories.add("elevated");
      }
      reasons.push(
        cardSemantic
          ? "card-like semantic or class signal"
          : "background combined with border, radius, or shadow",
      );
      confidence = cardSemantic ? 0.9 : 0.82;
    }

    if (tag === "hr" || role === "separator") {
      categories.add("divider");
      reasons.push("horizontal rule or separator role");
      confidence = Math.max(confidence, 0.92);
    } else if (hasBorder || hasOutline) {
      categories.add("border");
      reasons.push(
        hasOutline ? "visible keyboard or focus outline" : "visible border",
      );
      confidence = Math.max(confidence, 0.7);
    }

    const isHeading =
      /^h[1-6]$/.test(tag) ||
      role === "heading" ||
      (Number.parseFloat(style.fontSize) >= 20 &&
        Number.parseInt(style.fontWeight, 10) >= 650);
    const isText =
      isHeading ||
      isLink ||
      isButton ||
      isInput ||
      TEXT_TAGS.has(tag) ||
      role === "text" ||
      hasDirectText(element);

    if (isHeading) {
      categories.add("heading");
      categories.add("primary-text");
      reasons.push("heading tag, role, or prominent typography");
      confidence = Math.max(
        confidence,
        /^h[1-6]$/.test(tag) || role === "heading" ? 0.96 : 0.72,
      );
    } else if (isText && !isLink && !isButton && !isInput) {
      const muted =
        opacity < 0.8 ||
        /(?:muted|secondary|subtle|caption|metadata)/.test(semantic) ||
        (Number.parseFloat(style.fontSize) > 0 &&
          Number.parseFloat(style.fontSize) < 12);
      categories.add(muted ? "secondary-text" : "primary-text");
      reasons.push(
        muted
          ? "text semantics, size, or opacity indicate secondary content"
          : "text tag, role, or direct text content",
      );
      confidence = Math.max(confidence, TEXT_TAGS.has(tag) ? 0.82 : 0.64);
    }
    if (isLink) {
      categories.add("link");
      reasons.push("anchor or link role");
      confidence = Math.max(confidence, 0.94);
    }
    if (isButton) {
      categories.add("button");
      reasons.push("interactive button or menu-item semantics");
      confidence = Math.max(confidence, 0.93);
    }
    if (isInput) {
      categories.add("input");
      reasons.push("form control tag or ARIA role");
      confidence = Math.max(confidence, 0.94);
    }

    const iconLike =
      isSvg ||
      role === "img" ||
      /(?:^|[\s_-])(icon|glyph)(?:$|[\s_-])/.test(semantic);
    if (iconLike) {
      categories.add("icon");
      if (isAccent) {
        categories.add("accent");
        reasons.push(
          "saturated SVG or control color is preserved as an accent",
        );
      } else {
        reasons.push("SVG or icon semantics");
      }
      confidence = Math.max(confidence, 0.78);
    }

    if (isAccent && (isButton || isSvg)) {
      categories.add("accent");
      reasons.push("saturated interactive or vector color is retained");
      confidence = Math.max(confidence, 0.86);
    }

    action = [...categories].some((category) =>
      THEMEABLE_CATEGORIES.has(category),
    )
      ? "recolor"
      : "preserve";
    if (isAccent && !isButton) {
      action = "preserve";
      reasons.push("accent artwork or icon retains its original color");
    }
    if (backgroundUnavailable) {
      action = "preserve";
      reasons.push(
        hasGradient
          ? "gradient background is left unchanged"
          : pseudoPaint
            ? "painted pseudo-element makes recoloring uncertain"
            : "background image is preserved",
      );
      confidence = Math.min(confidence, 0.4);
    }
  }

  const colorLikeText =
    categories.has("primary-text") ||
    categories.has("secondary-text") ||
    categories.has("heading") ||
    categories.has("link");
  const hasContrastFailure =
    colorLikeText &&
    !backgroundUnavailable &&
    typeof contrast === "number" &&
    contrast < 4.5;
  if (hasContrastFailure) {
    reasons.push("effective foreground and background contrast is below 4.5:1");
    confidence = Math.min(confidence, 0.75);
  }
  const customPropertySamples = inspectEffects
    ? hasColorCustomProperties(style)
    : 0;
  const hasOpenShadowRoot =
    "shadowRoot" in element && element.shadowRoot !== null;

  return {
    element,
    categories: categories.size ? [...categories] : ["unknown"],
    backgroundColor: style.backgroundColor,
    effectiveBackground: toCssColor(effectiveBackground),
    textColor: style.color,
    effectiveText,
    linkColor: categories.has("link") ? style.color : null,
    hasGradient,
    hasBackgroundImage,
    hasPseudoPaint: pseudoPaint,
    typography: colorLikeText,
    svg: tag === "svg",
    hasOpenShadowRoot,
    fontFamily: colorLikeText ? style.fontFamily : "",
    fontSize: colorLikeText ? style.fontSize : "",
    fontWeight: colorLikeText ? style.fontWeight : "",
    lineHeight: colorLikeText ? style.lineHeight : "",
    opacity: colorLikeText ? String(opacity) : "",
    headingLevel: /^h[1-6]$/.test(tag) ? tag : null,
    hasBorder,
    borderColor: hasBorder ? style.borderColor : "",
    outlineColor: hasOutline ? style.outlineColor : "",
    hasOutline,
    hasShadow,
    hasTextShadow,
    hasContrastFailure,
    customPropertySamples,
    backgroundImage: hasBackground ? style.backgroundImage : "",
    svgFill,
    svgStroke,
    controlAppearance: ["input", "textarea", "select", "option"].includes(tag)
      ? style.appearance
      : "",
    confidence,
    reason: reasons.join("; ") || "no reliable theme role was identified",
    action,
    accentText:
      isAccent && (isButton || isSvg)
        ? contrastRatio(
            { red: 255, green: 255, blue: 255, alpha: 1 },
            effectiveBackground,
          ) >=
          contrastRatio(
            { red: 0, green: 0, blue: 0, alpha: 1 },
            effectiveBackground,
          )
          ? "light"
          : "dark"
        : null,
  };
}

function makeSession(
  document: Document,
  roots: Element[],
  records: Map<Element, ElementAnalysis>,
  skipKnown: boolean,
  inspectEffects = false,
): ScanSession {
  const walkers = roots.map((root) => document.createTreeWalker(root, 1));
  return {
    walkers,
    walkerIndex: 0,
    seen: new Set(),
    seenShadowRoots: new Set(),
    shadowRoots: new Set(),
    records,
    inspected: 0,
    openShadowRoots: 0,
    skipKnown,
    inspectEffects,
    styleCache: new Map(),
  };
}

export class PageAnalyzer {
  private readonly listeners = new Set<Listener>();
  private readonly markers = new Map<Element, RoleMarker>();
  private readonly surfaceMarkerIds = new WeakMap<Element, number>();
  private readonly shadowRoots = new Set<ShadowRoot>();
  private readonly queueRoots = new Set<Element>();
  private readonly changedElements = new Set<Element>();
  private records = new Map<Element, ElementAnalysis>();
  private snapshot: PageAnalysisSummary = {
    status: "idle",
    runMode: "quick",
    progress: 0,
    inspected: 0,
    categoryCounts: emptyCategoryCounts(),
    metrics: {
      typographySamples: 0,
      uniqueFontFamilies: 0,
      headingLevels: 0,
      adjustedOpacityText: 0,
      gradientBackgrounds: 0,
      formControls: 0,
      customControlAppearances: 0,
      styledBorders: 0,
      svgSamples: 0,
      svgFillSamples: 0,
      svgStrokeSamples: 0,
      openShadowRoots: 0,
      pseudoElements: 0,
      shadowSamples: 0,
      outlineSamples: 0,
      customPropertySamples: 0,
      contrastFailures: 0,
    },
    confidence: 0,
    durationMs: 0,
    adaptive: false,
    sampledBackground: null,
    sampledSurface: null,
    sampledLink: null,
    sampledAccent: null,
    diagnostics: [],
  };
  private rolesActive = false;
  private adaptiveObserver: MutationObserver | undefined;
  private adaptiveSession: ScanSession | undefined;
  private deepSession: ScanSession | undefined;
  private deepRecords = new Map<Element, ElementAnalysis>();
  private deepStartedAt = 0;
  private pendingRun: AnalysisRunMode | undefined;
  private waitingForDom = false;
  private deepTask: ScheduledTask | undefined;
  private adaptiveTask: ScheduledTask | undefined;
  private pruneRequested = false;
  private nextSurfaceMarkerId = 1;

  constructor(
    private readonly document: Document,
    private readonly view: Window,
  ) {}

  getSnapshot(): PageAnalysisSummary {
    return {
      ...this.snapshot,
      categoryCounts: { ...this.snapshot.categoryCounts },
      metrics: { ...this.snapshot.metrics },
      diagnostics: this.snapshot.diagnostics.map((item) => ({ ...item })),
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  runQuick(): void {
    this.cancelDeepRun();
    this.pendingRun = "quick";
    if (!this.ensureBody()) {
      return;
    }

    const startedAt = this.view.performance.now();
    try {
      const session = makeSession(
        this.document,
        [this.document.body!],
        new Map(),
        false,
      );
      this.inspectRootElements(session);
      this.processSession(session, QUICK_LIMIT);
      this.commitRecords(session.records, session.shadowRoots);
      this.updateSummary(
        session.records,
        session.inspected,
        session.openShadowRoots,
        "ready",
        "quick",
        100,
        this.view.performance.now() - startedAt,
      );
      this.pendingRun = undefined;
      this.publish();
    } catch (error) {
      this.reportFailure("quick scan", error);
    }
  }

  runDeep(): void {
    this.cancelDeepRun();
    this.pendingRun = "deep";
    if (!this.ensureBody()) {
      return;
    }

    try {
      this.deepStartedAt = this.view.performance.now();
      this.deepRecords = new Map(this.records);
      this.deepSession = makeSession(
        this.document,
        [this.document.body!],
        this.deepRecords,
        true,
        true,
      );
      this.inspectRootElements(this.deepSession);
      this.snapshot = {
        ...this.snapshot,
        status: "analyzing",
        runMode: "deep",
        progress: 0,
        inspected: 0,
      };
      this.pendingRun = undefined;
      this.publish();
      this.scheduleDeepChunk();
    } catch (error) {
      this.reportFailure("deep scan", error);
    }
  }

  setAdaptive(enabled: boolean): void {
    if (this.snapshot.adaptive === enabled) {
      return;
    }
    if (enabled) {
      const MutationObserverConstructor =
        this.document.defaultView?.MutationObserver;
      if (!MutationObserverConstructor || !this.document.body) {
        this.snapshot = {
          ...this.snapshot,
          status: "error",
          adaptive: false,
        };
        this.publish();
        return;
      }

      this.adaptiveObserver = new MutationObserverConstructor(
        this.onAdaptiveMutations,
      );
      this.adaptiveObserver.observe(this.document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "class",
          "style",
          "hidden",
          "role",
          "aria-label",
          "alt",
          "title",
        ],
      });
      this.snapshot = { ...this.snapshot, adaptive: true };
    } else {
      this.stopAdaptiveObserver();
      this.snapshot = { ...this.snapshot, adaptive: false };
    }
    this.publish();
  }

  cancelPendingDeepScan(): void {
    this.cancelDeepRun();
  }

  setRolesActive(active: boolean): void {
    if (this.rolesActive === active) {
      return;
    }
    this.rolesActive = active;
    if (active) {
      this.syncRoleMarkers();
    } else {
      this.clearRoleMarkers();
    }
  }

  getOpenShadowRoots(): ShadowRoot[] {
    return [...this.shadowRoots].filter((root) => root.host.isConnected);
  }

  getSurfaceThemeCss(theme: ThemeMap): string {
    if (theme.mode !== "dark") {
      return "";
    }
    const groups = new Map<
      string,
      {
        selectors: string[];
        borderSelectors: string[];
        background: string;
        border?: string;
      }
    >();
    const targetSurface = parseCssColor(theme.surface);
    if (!targetSurface) {
      return "";
    }
    for (const [element, analysis] of this.records) {
      if (!analysis.categories.includes("surface")) {
        continue;
      }
      const markerId = this.surfaceMarkerIds.get(element);
      const original = parseCssColor(analysis.backgroundColor);
      if (markerId === undefined || !original || original.alpha === 0) {
        continue;
      }
      const source =
        original.alpha < 1 ? composite(original, targetSurface) : original;
      const targetLightness = Math.min(
        getHslLightness(source),
        getHslLightness(targetSurface),
      );
      const mappedBackground = toCssColor(
        adjustLightness(source, targetLightness, 0.9),
      );
      const mappedSurface = parseCssColor(mappedBackground)!;
      const originalBorder = parseCssColor(analysis.borderColor);
      const mappedBorder =
        analysis.hasBorder && originalBorder
          ? toCssColor(ensureContrast(originalBorder, mappedSurface, 3.2))
          : undefined;
      const key = `${mappedBackground}|${mappedBorder ?? ""}`;
      const group = groups.get(key) ?? {
        selectors: [],
        borderSelectors: [],
        background: mappedBackground,
        border: mappedBorder,
      };
      const selector = `[${PAGE_ROLE_ATTRIBUTE}~="surface-tone-${markerId}"]`;
      group.selectors.push(selector);
      if (mappedBorder) {
        group.borderSelectors.push(
          `${selector}[${PAGE_ROLE_ATTRIBUTE}~="border"]:not([${PAGE_ROLE_ATTRIBUTE}~="accent"])`,
        );
      }
      groups.set(key, group);
    }
    return [...groups.values()]
      .map(({ selectors, borderSelectors, background, border }) => {
        const rules = [
          `${selectors.join(",\n")} {\n  background-color: ${background} !important;\n}`,
        ];
        if (border && borderSelectors.length) {
          rules.push(
            `${borderSelectors.join(",\n")} {\n  border-color: ${border} !important;\n}`,
          );
        }
        return rules.join("\n");
      })
      .join("\n\n");
  }

  dispose(): void {
    this.cancelDeepRun();
    this.stopAdaptiveObserver();
    this.removeDomContentLoadedListener();
    this.setRolesActive(false);
    this.shadowRoots.clear();
    this.listeners.clear();
  }

  private readonly onDomContentLoaded = (): void => {
    this.waitingForDom = false;
    const pending = this.pendingRun;
    if (pending === "deep") {
      this.runDeep();
    } else if (pending === "quick") {
      this.runQuick();
    }
  };

  private readonly onAdaptiveMutations = (
    mutations: MutationRecord[],
  ): void => {
    for (const mutation of mutations) {
      if (mutation.type === "attributes" && mutation.target.nodeType === 1) {
        this.addBounded(this.changedElements, mutation.target as Element);
      }
      for (const node of Array.from(mutation.addedNodes)) {
        if (node.nodeType === 1) {
          this.addBounded(this.queueRoots, node as Element);
        }
      }
      if (mutation.removedNodes.length > 0) {
        this.pruneRequested = true;
      }
    }
    this.scheduleAdaptiveChunk();
  };

  private ensureBody(): boolean {
    if (this.document.body) {
      this.removeDomContentLoadedListener();
      return true;
    }
    this.snapshot = {
      ...this.snapshot,
      status: "analyzing",
      progress: 0,
      runMode: this.pendingRun ?? this.snapshot.runMode,
    };
    this.publish();
    if (!this.waitingForDom) {
      this.waitingForDom = true;
      this.document.addEventListener(
        "DOMContentLoaded",
        this.onDomContentLoaded,
        { once: true },
      );
    }
    return false;
  }

  private removeDomContentLoadedListener(): void {
    if (this.waitingForDom) {
      this.document.removeEventListener(
        "DOMContentLoaded",
        this.onDomContentLoaded,
      );
      this.waitingForDom = false;
    }
  }

  private inspectRootElements(session: ScanSession): void {
    const root = this.document.documentElement;
    const body = this.document.body;
    if (root) {
      this.inspectElement(root, session, false);
    }
    if (body && body !== root) {
      this.inspectElement(body, session, false);
    }
  }

  private processSession(
    session: ScanSession,
    limit: number,
    shouldContinue: () => boolean = () => true,
  ): void {
    while (session.inspected < limit && shouldContinue()) {
      const element = this.nextElement(session);
      if (!element) {
        return;
      }
      session.inspected += 1;
      this.inspectElement(element, session, session.skipKnown);
    }
  }

  private nextElement(session: ScanSession): Element | undefined {
    while (session.walkerIndex < session.walkers.length) {
      const node = session.walkers[session.walkerIndex]!.nextNode();
      if (node) {
        const element = node as Element;
        if (!session.seen.has(element)) {
          session.seen.add(element);
          return element;
        }
        continue;
      }
      session.walkerIndex += 1;
    }
    return undefined;
  }

  private inspectElement(
    element: Element,
    session: ScanSession,
    skipKnown: boolean,
  ): void {
    if (
      element.shadowRoot &&
      !session.seenShadowRoots.has(element.shadowRoot)
    ) {
      session.seenShadowRoots.add(element.shadowRoot);
      session.openShadowRoots += 1;
      if (session.shadowRoots.size < MAX_OPEN_SHADOW_ROOTS) {
        session.shadowRoots.add(element.shadowRoot);
        session.walkers.push(
          this.document.createTreeWalker(element.shadowRoot, 1),
        );
      }
    }
    if (skipKnown && session.records.has(element)) {
      return;
    }
    const analysis = classifyElement(
      element,
      this.view,
      session.styleCache,
      session.inspectEffects,
    );
    if (analysis?.categories.length) {
      session.records.set(element, analysis);
    } else {
      session.records.delete(element);
    }
  }

  private commitRecords(
    records: Map<Element, ElementAnalysis>,
    shadowRoots: Set<ShadowRoot>,
  ): void {
    this.records = records;
    this.shadowRoots.clear();
    for (const root of shadowRoots) {
      this.shadowRoots.add(root);
    }
    this.pruneDisconnectedRecords();
    this.enforceRecordLimit();
    if (this.rolesActive) {
      this.syncRoleMarkers();
    }
  }

  private scheduleDeepChunk(): void {
    if (this.deepTask || !this.deepSession) {
      return;
    }
    if (typeof this.view.requestIdleCallback === "function") {
      this.deepTask = {
        id: this.view.requestIdleCallback(
          (deadline) => {
            this.deepTask = undefined;
            this.processDeepChunk(deadline);
          },
          { timeout: 1000 },
        ),
        kind: "idle",
      };
      return;
    }
    this.deepTask = this.schedule(() => {
      this.deepTask = undefined;
      this.processDeepChunk();
    });
  }

  private processDeepChunk(deadline?: IdleDeadlineLike): void {
    const session = this.deepSession;
    if (!session) {
      return;
    }
    try {
      const batchStart = session.inspected;
      this.processSession(
        session,
        Math.min(DEEP_LIMIT, session.inspected + DEEP_BATCH_SIZE),
        () =>
          !deadline ||
          deadline.didTimeout ||
          session.inspected === batchStart ||
          deadline.timeRemaining() > 1,
      );
      const complete =
        session.walkerIndex >= session.walkers.length ||
        session.inspected >= DEEP_LIMIT;
      const progress = complete
        ? 100
        : Math.min(99, Math.round((session.inspected / DEEP_LIMIT) * 100));
      this.updateSummary(
        session.records,
        session.inspected,
        session.openShadowRoots,
        complete ? "ready" : "analyzing",
        "deep",
        progress,
        complete ? this.view.performance.now() - this.deepStartedAt : 0,
      );
      if (complete) {
        this.commitRecords(session.records, session.shadowRoots);
        this.deepSession = undefined;
        this.deepRecords = new Map();
      }
      this.publish();
      if (!complete) {
        this.scheduleDeepChunk();
      }
    } catch (error) {
      this.deepSession = undefined;
      console.error("Page analysis failed during deep scan.", error);
      this.snapshot = { ...this.snapshot, status: "error" };
      this.publish();
    }
  }

  private scheduleAdaptiveChunk(): void {
    if (
      this.adaptiveTask ||
      (!this.queueRoots.size &&
        !this.changedElements.size &&
        !this.pruneRequested)
    ) {
      return;
    }
    this.adaptiveTask = this.schedule(() => {
      this.adaptiveTask = undefined;
      this.processAdaptiveChunk();
    });
  }

  private processAdaptiveChunk(): void {
    try {
      const styleCache = new Map<Element, CSSStyleDeclaration>();
      for (const element of this.changedElements) {
        const analysis = classifyElement(element, this.view, styleCache, true);
        if (analysis?.categories.length) {
          this.records.set(element, analysis);
        } else {
          this.records.delete(element);
        }
      }
      this.changedElements.clear();

      if (!this.adaptiveSession && this.queueRoots.size) {
        const roots = [...this.queueRoots];
        this.queueRoots.clear();
        this.adaptiveSession = makeSession(
          this.document,
          roots,
          this.records,
          true,
          true,
        );
        for (const root of roots) {
          this.adaptiveSession.seen.add(root);
          this.adaptiveSession.inspected += 1;
          this.inspectElement(root, this.adaptiveSession, false);
        }
      }

      const session = this.adaptiveSession;
      if (session) {
        this.processSession(
          session,
          Math.min(
            MAX_TRACKED_ELEMENTS,
            session.inspected + ADAPTIVE_BATCH_SIZE,
          ),
        );
        for (const root of session.shadowRoots) {
          this.shadowRoots.add(root);
        }
        if (
          session.walkerIndex >= session.walkers.length ||
          session.inspected >= MAX_TRACKED_ELEMENTS
        ) {
          this.adaptiveSession = undefined;
        }
      }

      this.pruneDisconnectedRecords();
      for (const root of this.shadowRoots) {
        if (!root.host.isConnected) {
          this.shadowRoots.delete(root);
        }
      }
      this.pruneRequested = false;
      this.enforceRecordLimit();
      if (this.rolesActive) {
        this.syncRoleMarkers();
      }
      this.updateSummary(
        this.records,
        this.records.size,
        this.shadowRoots.size,
        "ready",
        this.snapshot.runMode,
        100,
        this.snapshot.durationMs,
      );
      this.publish();
      this.scheduleAdaptiveChunk();
    } catch (error) {
      console.error("Adaptive page analysis failed.", error);
      this.snapshot = { ...this.snapshot, status: "error" };
      this.publish();
    }
  }

  private addBounded(target: Set<Element>, element: Element): void {
    if (target.size >= MAX_QUEUED_ROOTS && !target.has(element)) {
      target.delete(target.values().next().value as Element);
    }
    target.add(element);
  }

  private stopAdaptiveObserver(): void {
    this.adaptiveObserver?.disconnect();
    this.adaptiveObserver = undefined;
    this.queueRoots.clear();
    this.changedElements.clear();
    this.adaptiveSession = undefined;
    this.cancelTask(this.adaptiveTask);
    this.adaptiveTask = undefined;
  }

  private cancelDeepRun(): void {
    this.deepSession = undefined;
    this.deepRecords = new Map();
    this.cancelTask(this.deepTask);
    this.deepTask = undefined;
  }

  private reportFailure(operation: string, error: unknown): void {
    this.deepSession = undefined;
    this.pendingRun = undefined;
    console.error(`Page analysis failed during ${operation}.`, error);
    this.snapshot = { ...this.snapshot, status: "error", progress: 0 };
    this.publish();
  }

  private schedule(callback: FrameRequestCallback): ScheduledTask {
    if (typeof this.view.requestAnimationFrame === "function") {
      return {
        id: this.view.requestAnimationFrame(callback),
        kind: "frame",
      };
    }
    return {
      id: this.view.setTimeout(() => callback(this.view.performance.now()), 0),
      kind: "timer",
    };
  }

  private cancelTask(task: ScheduledTask | undefined): void {
    if (!task) {
      return;
    }
    if (task.kind === "frame") {
      this.view.cancelAnimationFrame(task.id);
    } else if (task.kind === "idle") {
      this.view.cancelIdleCallback(task.id);
    } else {
      this.view.clearTimeout(task.id);
    }
  }

  private pruneDisconnectedRecords(): void {
    for (const element of this.records.keys()) {
      if (!element.isConnected) {
        this.records.delete(element);
        this.restoreMarker(element);
      }
    }
  }

  private enforceRecordLimit(): void {
    while (this.records.size > MAX_TRACKED_ELEMENTS) {
      const oldest = this.records.keys().next().value as Element | undefined;
      if (!oldest) {
        return;
      }
      this.records.delete(oldest);
      this.restoreMarker(oldest);
    }
  }

  private syncRoleMarkers(): void {
    for (const [element, marker] of this.markers) {
      if (!this.records.has(element)) {
        this.restoreMarker(element);
        continue;
      }
      const next = this.roleValue(element, this.records.get(element)!);
      if (!next) {
        this.restoreMarker(element);
        continue;
      }
      if (next !== marker.applied) {
        element.setAttribute(PAGE_ROLE_ATTRIBUTE, next);
        marker.applied = next;
      }
    }

    for (const [element, analysis] of this.records) {
      if (this.markers.has(element)) {
        continue;
      }
      const roleValue = this.roleValue(element, analysis);
      if (
        !roleValue ||
        element.hasAttribute(PAGE_ROLE_ATTRIBUTE) ||
        !element.isConnected
      ) {
        continue;
      }
      element.setAttribute(PAGE_ROLE_ATTRIBUTE, roleValue);
      this.markers.set(element, { previous: null, applied: roleValue });
    }
  }

  private roleValue(element: Element, analysis: ElementAnalysis): string {
    if (analysis.action !== "recolor") {
      return "";
    }
    const categories: string[] = analysis.categories
      .filter((category) => THEMEABLE_CATEGORIES.has(category))
      .map((category) => category);
    if (
      analysis.categories.includes("surface") &&
      parseCssColor(analysis.backgroundColor)?.alpha
    ) {
      let markerId = this.surfaceMarkerIds.get(element);
      if (markerId === undefined) {
        markerId = this.nextSurfaceMarkerId;
        this.nextSurfaceMarkerId += 1;
        this.surfaceMarkerIds.set(element, markerId);
      }
      categories.push(`surface-tone-${markerId}`);
    }
    const accentText = analysis.accentText
      ? `accent-text-${analysis.accentText}`
      : "";
    return [...categories, accentText].filter(Boolean).join(" ");
  }

  private clearRoleMarkers(): void {
    for (const element of this.markers.keys()) {
      this.restoreMarker(element);
    }
  }

  private restoreMarker(element: Element): void {
    const marker = this.markers.get(element);
    if (!marker) {
      return;
    }
    if (element.getAttribute(PAGE_ROLE_ATTRIBUTE) === marker.applied) {
      if (marker.previous === null) {
        element.removeAttribute(PAGE_ROLE_ATTRIBUTE);
      } else {
        element.setAttribute(PAGE_ROLE_ATTRIBUTE, marker.previous);
      }
    }
    this.markers.delete(element);
  }

  private updateSummary(
    records: Map<Element, ElementAnalysis>,
    inspected: number,
    openShadowRoots: number,
    status: PageAnalysisSummary["status"],
    runMode: AnalysisRunMode,
    progress: number,
    durationMs: number,
  ): void {
    const categoryCounts = emptyCategoryCounts();
    const metrics: AnalysisMetrics = {
      typographySamples: 0,
      uniqueFontFamilies: 0,
      headingLevels: 0,
      adjustedOpacityText: 0,
      gradientBackgrounds: 0,
      formControls: 0,
      customControlAppearances: 0,
      styledBorders: 0,
      svgSamples: 0,
      svgFillSamples: 0,
      svgStrokeSamples: 0,
      openShadowRoots,
      pseudoElements: 0,
      shadowSamples: 0,
      outlineSamples: 0,
      customPropertySamples: 0,
      contrastFailures: 0,
    };
    const fontFamilies = new Set<string>();
    const headingLevels = new Set<string>();
    let sampledBackground: string | null = null;
    let sampledSurface: string | null = null;
    let sampledLink: string | null = null;
    let sampledAccent: string | null = null;

    for (const analysis of records.values()) {
      for (const category of analysis.categories) {
        categoryCounts[category] += 1;
      }
      if (analysis.typography) {
        metrics.typographySamples += 1;
        if (analysis.opacity && Number.parseFloat(analysis.opacity) < 0.99) {
          metrics.adjustedOpacityText += 1;
        }
        if (analysis.fontFamily) {
          fontFamilies.add(analysis.fontFamily);
        }
      }
      if (analysis.headingLevel) {
        headingLevels.add(analysis.headingLevel);
      }
      if (analysis.hasGradient) {
        metrics.gradientBackgrounds += 1;
      }
      if (analysis.hasPseudoPaint) {
        metrics.pseudoElements += 1;
      }
      if (analysis.hasShadow || analysis.hasTextShadow) {
        metrics.shadowSamples += 1;
      }
      if (analysis.hasOutline) {
        metrics.outlineSamples += 1;
      }
      metrics.customPropertySamples += analysis.customPropertySamples;
      if (analysis.hasContrastFailure) {
        metrics.contrastFailures += 1;
      }
      if (analysis.categories.includes("input")) {
        metrics.formControls += 1;
        if (
          analysis.controlAppearance &&
          analysis.controlAppearance !== "auto"
        ) {
          metrics.customControlAppearances += 1;
        }
      }
      if (analysis.svg) {
        metrics.svgSamples += 1;
        if (analysis.svgFill && analysis.svgFill !== "none") {
          metrics.svgFillSamples += 1;
        }
        if (analysis.svgStroke && analysis.svgStroke !== "none") {
          metrics.svgStrokeSamples += 1;
        }
      }
      if (analysis.hasBorder) {
        metrics.styledBorders += 1;
      }
      if (
        !sampledBackground &&
        analysis.categories.includes("main-background") &&
        !isTransparent(analysis.backgroundColor) &&
        analysis.action === "recolor"
      ) {
        sampledBackground = analysis.backgroundColor;
      }
      if (
        !sampledSurface &&
        analysis.categories.includes("surface") &&
        analysis.action === "recolor"
      ) {
        sampledSurface = analysis.effectiveBackground;
      }
      metrics.uniqueFontFamilies = fontFamilies.size;
      metrics.headingLevels = headingLevels.size;
      if (!sampledLink && analysis.linkColor) {
        sampledLink = analysis.linkColor;
      }
      if (
        !sampledAccent &&
        analysis.categories.includes("accent") &&
        analysis.backgroundColor
      ) {
        sampledAccent = analysis.backgroundColor;
      }
    }

    const meaningfulCategories = [
      "main-background",
      "surface",
      "primary-text",
      "heading",
      "link",
      "button",
      "input",
    ] as const;
    const evidenceCount = meaningfulCategories.filter(
      (category) => categoryCounts[category] > 0,
    ).length;
    const confidence =
      records.size === 0
        ? 0
        : Math.min(
            96,
            Math.round(
              18 + evidenceCount * 10 + Math.min(12, records.size / 20),
            ),
          );
    const priority = (analysis: ElementAnalysis): number => {
      const priorityRole = analysis.categories.some((category) =>
        [
          "main-background",
          "secondary-background",
          "surface",
          "heading",
          "link",
          "button",
          "input",
          "image",
          "video",
          "logo",
        ].includes(category),
      )
        ? 20
        : analysis.hasGradient || analysis.hasPseudoPaint
          ? 12
          : analysis.categories.includes("unknown")
            ? 0
            : 8;
      return priorityRole + analysis.confidence;
    };
    const diagnostics: ElementDebugReport[] = [...records.values()]
      .filter(
        (analysis) =>
          !analysis.categories.includes("unknown") ||
          analysis.hasGradient ||
          analysis.hasPseudoPaint ||
          analysis.hasContrastFailure,
      )
      .sort((first, second) => priority(second) - priority(first))
      .slice(0, 24)
      .map((analysis, index) => {
        const order: AnalysisCategory[] = [
          "main-background",
          "secondary-background",
          "surface",
          "heading",
          "primary-text",
          "secondary-text",
          "link",
          "button",
          "input",
          "border",
          "divider",
          "icon",
          "accent",
          "image",
          "video",
          "logo",
          "decorative",
          "unknown",
        ];
        return {
          sampleId: index + 1,
          element: analysis.element.tagName.toLowerCase(),
          detectedRole:
            order.find((category) => analysis.categories.includes(category)) ??
            "unknown",
          detectedCategories: [...analysis.categories],
          reason: analysis.reason,
          confidence: Math.round(analysis.confidence * 100),
          originalBackground: analysis.backgroundColor || null,
          originalText: analysis.textColor || null,
          originalBorder: analysis.borderColor || null,
          effectiveBackground:
            analysis.hasGradient || analysis.hasBackgroundImage
              ? null
              : analysis.effectiveBackground,
          effectiveText: analysis.effectiveText,
          selectedThemeBackground: null,
          selectedThemeText: null,
          accentText: analysis.accentText,
          action: analysis.action,
        };
      });

    this.snapshot = {
      status,
      runMode,
      progress,
      inspected,
      categoryCounts,
      metrics,
      confidence,
      durationMs,
      adaptive: this.snapshot.adaptive,
      sampledBackground,
      sampledSurface,
      sampledLink,
      sampledAccent,
      diagnostics,
    };
  }

  private publish(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
