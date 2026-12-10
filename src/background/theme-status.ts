import { getSupportedHostname } from "@shared/site-support";
import {
  THEME_STATUS_CHANGED,
  THEME_STATUS_GET,
  THEME_STATUS_QUERY,
  THEME_STATUS_REPORT,
  THEME_STATUS_RESPONSE,
  isThemeStatusState,
  type ThemeStatusState,
} from "@shared/theme-status";

interface StatusTab {
  id?: number;
  url?: string;
  status?: string;
}

interface StatusSender {
  id?: string;
  url?: string;
  tab?: StatusTab;
}

interface StatusEvent<T> {
  addListener(listener: T): void;
}

export interface ThemeStatusApi {
  action: {
    setBadgeText(details: { text: string; tabId?: number }): Promise<void>;
    setBadgeBackgroundColor(details: {
      color: string;
      tabId?: number;
    }): Promise<void>;
    setBadgeTextColor(details: {
      color: string;
      tabId?: number;
    }): Promise<void>;
  };
  tabs: {
    onActivated: StatusEvent<(info: { tabId: number }) => void>;
    onUpdated: StatusEvent<
      (
        tabId: number,
        changeInfo: { status?: string; url?: string },
        tab: StatusTab,
      ) => void
    >;
    onRemoved: StatusEvent<(tabId: number) => void>;
    get(tabId: number): Promise<StatusTab>;
    sendMessage(tabId: number, message: unknown): Promise<unknown>;
  };
  runtime: {
    id?: string;
    onMessage: StatusEvent<
      (
        message: unknown,
        sender: StatusSender,
        sendResponse: (response: unknown) => void,
      ) => boolean | void
    >;
    sendMessage(message: unknown): Promise<unknown>;
  };
}

interface StatusEntry {
  host?: string;
  status: ThemeStatusState;
}

interface BadgeAppearance {
  text: string;
  color: string;
}

const BADGES: Record<ThemeStatusState, BadgeAppearance> = {
  "dark-active": { text: "ON", color: "#16803c" },
  "light-active": { text: "ON", color: "#2563eb" },
  disabled: { text: "OFF", color: "#6b7280" },
  "already-dark": { text: "ON", color: "#16803c" },
  analyzing: { text: "...", color: "#b7791f" },
  "reload-required": { text: "R", color: "#b7791f" },
  unsupported: { text: "—", color: "#6b7280" },
  error: { text: "!", color: "#b42318" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getHost(url: string | undefined): string | undefined {
  return url ? getSupportedHostname(url) : undefined;
}

function parseStatusResponse(
  value: unknown,
): { status: ThemeStatusState; host?: string } | undefined {
  if (
    !isRecord(value) ||
    value.type !== THEME_STATUS_RESPONSE ||
    !isThemeStatusState(value.status)
  ) {
    return undefined;
  }
  return {
    status: value.status,
    host: typeof value.host === "string" ? value.host : undefined,
  };
}

export function installThemeStatusController(api: ThemeStatusApi): void {
  const statuses = new Map<number, StatusEntry>();

  void Promise.all([
    api.action.setBadgeBackgroundColor({ color: BADGES.unsupported.color }),
    api.action.setBadgeTextColor({ color: "#ffffff" }),
    api.action.setBadgeText({ text: BADGES.unsupported.text }),
  ]).catch((error: unknown) => {
    console.error(
      "Webpage Bulb could not initialize the toolbar badge.",
      error,
    );
  });

  function applyBadge(tabId: number, status: ThemeStatusState): void {
    const badge = BADGES[status];
    void Promise.all([
      api.action.setBadgeBackgroundColor({ color: badge.color, tabId }),
      api.action.setBadgeTextColor({ color: "#ffffff", tabId }),
      api.action.setBadgeText({ text: badge.text, tabId }),
    ]).catch((error: unknown) => {
      if (statuses.has(tabId)) {
        console.error(
          "Webpage Bulb could not update the toolbar badge.",
          error,
        );
      }
    });
  }

  function notifyPopup(tabId: number, status: ThemeStatusState): void {
    void api.runtime
      .sendMessage({ type: THEME_STATUS_CHANGED, tabId, status })
      .catch(() => undefined);
  }

  function setStatus(
    tabId: number,
    status: ThemeStatusState,
    host?: string,
  ): void {
    const previous = statuses.get(tabId);
    if (previous?.status === status && previous.host === host) {
      return;
    }

    statuses.set(tabId, { status, host });
    applyBadge(tabId, status);
    notifyPopup(tabId, status);
  }

  function requestContentStatus(tabId: number): void {
    void api.tabs
      .sendMessage(tabId, { type: THEME_STATUS_QUERY })
      .then((response) => {
        const result = parseStatusResponse(response);
        const entry = statuses.get(tabId);
        if (result && entry) {
          setStatus(tabId, result.status, entry.host ?? result.host);
        }
      })
      .catch((error: unknown) => {
        const entry = statuses.get(tabId);
        if (entry?.status === "analyzing") {
          setStatus(
            tabId,
            entry.host ? "reload-required" : "unsupported",
            entry.host,
          );
          console.warn(
            "Webpage Bulb could not query the active page status.",
            error,
          );
        }
      });
  }

  function refreshTabStatus(tabId: number): void {
    void api.tabs
      .get(tabId)
      .then((tab) => {
        const host = getHost(tab.url);
        if (host) {
          const current = statuses.get(tabId);
          if (
            !current ||
            current.host !== host ||
            current.status === "unsupported"
          ) {
            setStatus(tabId, "analyzing", host);
          }
          if (
            tab.status !== "loading" &&
            statuses.get(tabId)?.status === "analyzing"
          ) {
            requestContentStatus(tabId);
          }
          return;
        }

        if (!tab.url) {
          setStatus(tabId, "analyzing");
          requestContentStatus(tabId);
        } else {
          setStatus(tabId, "unsupported");
        }
      })
      .catch((error: unknown) => {
        setStatus(tabId, "unsupported");
        console.warn("Webpage Bulb could not inspect the selected tab.", error);
      });
  }

  function setStatusForUrl(tabId: number, url?: string): void {
    if (!url) {
      const currentHost = statuses.get(tabId)?.host;
      setStatus(tabId, currentHost ? "analyzing" : "unsupported", currentHost);
      return;
    }
    const host = getHost(url);
    if (!host) {
      setStatus(tabId, "unsupported");
      return;
    }
    setStatus(tabId, "analyzing", host);
  }

  api.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (sender.id && api.runtime.id && sender.id !== api.runtime.id) {
      return;
    }
    if (!isRecord(message) || typeof message.type !== "string") {
      return;
    }

    if (message.type === THEME_STATUS_REPORT) {
      const tabId = sender.tab?.id;
      const host = getHost(sender.url);
      if (
        typeof tabId === "number" &&
        isThemeStatusState(message.status) &&
        host
      ) {
        const current = statuses.get(tabId);
        if (!current?.host || current.host === host) {
          setStatus(tabId, message.status, host);
        }
        sendResponse({
          accepted: current?.host === undefined || current.host === host,
        });
      }
      return;
    }

    if (
      message.type === THEME_STATUS_GET &&
      typeof message.tabId === "number" &&
      Number.isInteger(message.tabId)
    ) {
      const status = statuses.get(message.tabId)?.status ?? "analyzing";
      sendResponse({
        type: THEME_STATUS_RESPONSE,
        tabId: message.tabId,
        status,
        host: statuses.get(message.tabId)?.host,
      });
      if (!statuses.has(message.tabId)) {
        setStatus(message.tabId, "analyzing");
        refreshTabStatus(message.tabId);
      }
    }
  });

  api.tabs.onActivated.addListener(({ tabId }) => {
    const current = statuses.get(tabId);
    if (current) {
      applyBadge(tabId, current.status);
    }
    refreshTabStatus(tabId);
  });

  api.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    const url = changeInfo.url ?? tab.url;
    if (changeInfo.status === "loading") {
      setStatusForUrl(tabId, url);
    } else if (changeInfo.url) {
      const host = getHost(url);
      const current = statuses.get(tabId);
      if (!host) {
        setStatus(tabId, "unsupported");
      } else if (current?.host !== host) {
        setStatus(tabId, "analyzing", host);
      }
    }
    if (changeInfo.status === "complete") {
      const host = getHost(url);
      if (!host) {
        const current = statuses.get(tabId);
        if (!url && current?.host) {
          setStatus(tabId, "analyzing", current.host);
          requestContentStatus(tabId);
          return;
        }
        setStatus(tabId, "unsupported");
        return;
      }
      const current = statuses.get(tabId);
      if (!current || current.host !== host || current.status === "analyzing") {
        setStatus(tabId, "analyzing", host);
        requestContentStatus(tabId);
      }
    }
  });

  api.tabs.onRemoved.addListener((tabId) => {
    statuses.delete(tabId);
  });
}
