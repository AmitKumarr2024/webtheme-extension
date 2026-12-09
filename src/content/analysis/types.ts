import type { AppearanceMode } from "@shared/types";

export const PAGE_ANALYSIS_PORT = "webpage-bulb-analysis";
export const PAGE_ROLE_ATTRIBUTE = "data-webpage-bulb-analysis";

export const ANALYSIS_CATEGORIES = [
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
  "icon",
  "image",
  "video",
  "logo",
  "divider",
  "accent",
  "decorative",
  "unknown",
] as const;

export type AnalysisCategory = (typeof ANALYSIS_CATEGORIES)[number];
export type AnalysisRunMode = "quick" | "deep";
export type AnalysisStatus = "idle" | "analyzing" | "ready" | "error";
export type ResolvedThemeMode = Extract<
  AppearanceMode,
  "dark" | "light" | "sepia"
>;

export type AnalysisCategoryCounts = Record<AnalysisCategory, number>;

export interface AnalysisMetrics {
  typographySamples: number;
  uniqueFontFamilies: number;
  headingLevels: number;
  adjustedOpacityText: number;
  gradientBackgrounds: number;
  formControls: number;
  customControlAppearances: number;
  styledBorders: number;
  svgSamples: number;
  svgFillSamples: number;
  svgStrokeSamples: number;
  openShadowRoots: number;
  pseudoElements: number;
  shadowSamples: number;
  outlineSamples: number;
  customPropertySamples: number;
  contrastFailures: number;
}

export interface ThemeMap {
  mode: ResolvedThemeMode;
  background: string;
  secondaryBackground: string;
  surface: string;
  elevatedSurface: string;
  primaryText: string;
  secondaryText: string;
  border: string;
  divider: string;
  link: string;
  accent: string;
  accentText: string;
  inputBackground: string;
  placeholderText: string;
}

export interface ElementDebugReport {
  sampleId: number;
  element: string;
  detectedRole: AnalysisCategory;
  detectedCategories: AnalysisCategory[];
  reason: string;
  confidence: number;
  originalBackground: string | null;
  originalText: string | null;
  originalBorder: string | null;
  effectiveBackground: string | null;
  effectiveText: string | null;
  selectedThemeBackground: string | null;
  selectedThemeText: string | null;
  accentText: "light" | "dark" | null;
  action: "recolor" | "preserve";
}

export interface PageAnalysisSummary {
  status: AnalysisStatus;
  runMode: AnalysisRunMode;
  progress: number;
  inspected: number;
  categoryCounts: AnalysisCategoryCounts;
  metrics: AnalysisMetrics;
  confidence: number;
  durationMs: number;
  adaptive: boolean;
  sampledBackground: string | null;
  sampledSurface: string | null;
  sampledLink: string | null;
  sampledAccent: string | null;
  diagnostics: ElementDebugReport[];
}

export interface PageAnalysisSnapshot extends PageAnalysisSummary {
  themeMap: ThemeMap | null;
  themeApplied: boolean;
}

export type AnalysisPortCommand =
  | { type: "analysis:state" }
  | { type: "analysis:run"; mode: AnalysisRunMode }
  | { type: "analysis:adaptive"; enabled: boolean };

export interface AnalysisPortEvent {
  type: "analysis:state";
  snapshot: PageAnalysisSnapshot;
}

export function emptyCategoryCounts(): AnalysisCategoryCounts {
  return Object.fromEntries(
    ANALYSIS_CATEGORIES.map((category) => [category, 0]),
  ) as AnalysisCategoryCounts;
}
