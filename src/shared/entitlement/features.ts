export type Plan = "free" | "pro";

const featureNames = {
  sepiaMode: "pro",
  themePresets: "pro",
  customColors: "pro",
  customCss: "pro",
  extendedRanges: "pro",
} as const;

export type Feature = keyof typeof featureNames;

export const FEATURES: Record<Feature, Plan> = featureNames;

// Client-side gating is a UX boundary only; real enforcement needs server-side license validation.
export function canUse(feature: Feature, plan: Plan): boolean {
  const requiredPlan: Plan = FEATURES[feature];
  return plan === "pro" || requiredPlan === "free";
}
