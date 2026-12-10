export const THEME_STATUS_REPORT = "theme-status:report";
export const THEME_STATUS_GET = "theme-status:get";
export const THEME_STATUS_CHANGED = "theme-status:changed";
export const THEME_STATUS_QUERY = "theme-status:query";
export const THEME_STATUS_RESPONSE = "theme-status:response";

export const THEME_STATUS_STATES = [
  "dark-active",
  "light-active",
  "disabled",
  "already-dark",
  "analyzing",
  "reload-required",
  "unsupported",
  "error",
] as const;

export type ThemeStatusState = (typeof THEME_STATUS_STATES)[number];

export interface ThemeStatusReport {
  type: typeof THEME_STATUS_REPORT;
  status: ThemeStatusState;
}

export interface ThemeStatusResponse {
  type: typeof THEME_STATUS_RESPONSE;
  tabId: number;
  status: ThemeStatusState;
  host?: string;
}

export interface ThemeStatusChanged {
  type: typeof THEME_STATUS_CHANGED;
  tabId: number;
  status: ThemeStatusState;
}

export function isThemeStatusState(value: unknown): value is ThemeStatusState {
  return (
    typeof value === "string" &&
    THEME_STATUS_STATES.includes(value as ThemeStatusState)
  );
}
