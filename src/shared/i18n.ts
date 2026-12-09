import type englishMessages from "../../public/_locales/en/messages.json";
import type { AppearanceMode } from "./types";

export type MessageKey = keyof typeof englishMessages;

const modeMessages: Record<AppearanceMode, MessageKey> = {
  light: "modeLight",
  dark: "modeDark",
  auto: "modeAuto",
  off: "modeOff",
  sepia: "modeSepia",
};

export function t(key: MessageKey, substitutions?: string | string[]): string {
  const message = chrome.i18n.getMessage(key, substitutions);
  if (!message) {
    throw new Error(`Missing localized message: ${key}`);
  }
  return message;
}

export function localizedMode(mode: AppearanceMode): string {
  return t(modeMessages[mode]);
}
