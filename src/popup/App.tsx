import { Moon, RotateCcw, SunMoon } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "@shared/i18n";
import { getSupportedHostname } from "@shared/site-support";
import { resolveSettings } from "@shared/storage";
import {
  THEME_STATUS_CHANGED,
  THEME_STATUS_GET,
  THEME_STATUS_RESPONSE,
  isThemeStatusState,
  type ThemeStatusState,
} from "@shared/theme-status";
import { RangeControl } from "@shared/ui/RangeControl";
import { Switch } from "@shared/ui/Switch";
import { useSettings } from "@shared/ui/useSettings";
import type { SiteSettings } from "@shared/types";

interface CurrentSite {
  tab: chrome.tabs.Tab;
  hostname: string;
}

type TabStatus = "loading" | "ready" | "unsupported";

const THEME_STATUS_LABELS: Record<ThemeStatusState, Parameters<typeof t>[0]> = {
  "dark-active": "siteStateOn",
  "light-active": "siteStateOn",
  "already-dark": "alreadyDarkMessage",
  disabled: "siteStateOff",
  analyzing: "themeStatusAnalyzing",
  "reload-required": "themeStatusReloadRequired",
  unsupported: "themeStatusUnsupported",
  error: "themeStatusError",
};

function isThemeStatusMessage(value: unknown): value is {
  type: typeof THEME_STATUS_CHANGED | typeof THEME_STATUS_RESPONSE;
  tabId: number;
  status: ThemeStatusState;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    (value.type === THEME_STATUS_CHANGED ||
      value.type === THEME_STATUS_RESPONSE) &&
    "tabId" in value &&
    typeof value.tabId === "number" &&
    "status" in value &&
    isThemeStatusState(value.status)
  );
}

export default function App() {
  const { settings, status, writeFailed, saveSettings } = useSettings();
  const [currentSite, setCurrentSite] = useState<CurrentSite | null>(null);
  const [tabStatus, setTabStatus] = useState<TabStatus>("loading");
  const [themeStatus, setThemeStatus] = useState<ThemeStatusState>("analyzing");
  const [reloadError, setReloadError] = useState(false);

  useEffect(() => {
    let active = true;
    void chrome.tabs
      .query({ active: true, currentWindow: true })
      .then((tabs) => {
        if (!active) {
          return;
        }
        const tab = tabs[0];
        const hostname = tab?.url ? getSupportedHostname(tab.url) : undefined;
        if (!tab || !hostname) {
          setThemeStatus("unsupported");
          setTabStatus("unsupported");
          return;
        }
        setCurrentSite({ tab, hostname });
        setThemeStatus("analyzing");
        setTabStatus("ready");
      })
      .catch((error: unknown) => {
        console.error("Webpage Bulb could not inspect the active tab.", error);
        if (active) {
          setTabStatus("unsupported");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const tabId = currentSite?.tab.id;
    if (typeof tabId !== "number") {
      return;
    }

    let active = true;
    let receivedChange = false;
    const onThemeStatusChanged = (message: unknown) => {
      if (
        isThemeStatusMessage(message) &&
        message.type === THEME_STATUS_CHANGED &&
        message.tabId === tabId
      ) {
        receivedChange = true;
        setThemeStatus(message.status);
      }
    };
    chrome.runtime.onMessage.addListener(onThemeStatusChanged);

    void chrome.runtime
      .sendMessage({ type: THEME_STATUS_GET, tabId })
      .then((response: unknown) => {
        if (
          active &&
          !receivedChange &&
          isThemeStatusMessage(response) &&
          response.type === THEME_STATUS_RESPONSE &&
          response.tabId === tabId
        ) {
          setThemeStatus(response.status);
        }
      })
      .catch((error: unknown) => {
        if (active && !receivedChange) {
          console.error(
            "Webpage Bulb could not read the page theme status.",
            error,
          );
          setThemeStatus("error");
        }
      });

    return () => {
      active = false;
      chrome.runtime.onMessage.removeListener(onThemeStatusChanged);
    };
  }, [currentSite?.tab.id]);

  async function updateCurrentSite(
    changes: Partial<SiteSettings>,
  ): Promise<boolean> {
    if (!settings || !currentSite) {
      return false;
    }
    const previous = settings.sites[currentSite.hostname] ?? {};
    return saveSettings({
      ...settings,
      sites: {
        ...settings.sites,
        [currentSite.hostname]: { ...previous, ...changes },
      },
    });
  }

  async function setCurrentSiteDark(enabled: boolean): Promise<void> {
    await updateCurrentSite({
      enabled,
      ...(enabled ? { mode: "dark" } : {}),
    });
  }

  async function resetAdjustments(): Promise<void> {
    if (!settings || !currentSite) {
      return;
    }
    const siteSettings = { ...settings.sites[currentSite.hostname] };
    delete siteSettings.brightness;
    delete siteSettings.contrast;
    const sites = { ...settings.sites };
    if (Object.keys(siteSettings).length === 0) {
      delete sites[currentSite.hostname];
    } else {
      sites[currentSite.hostname] = siteSettings;
    }
    await saveSettings({ ...settings, sites });
  }

  async function reloadCurrentTab(): Promise<void> {
    if (typeof currentSite?.tab.id !== "number") {
      return;
    }
    try {
      await chrome.tabs.reload(currentSite.tab.id);
      setReloadError(false);
    } catch (error) {
      console.error("Webpage Bulb could not reload the active tab.", error);
      setReloadError(true);
    }
  }

  if (tabStatus === "loading" || status === "loading") {
    return (
      <main className="popup-state" role="status">
        {t("loading")}
      </main>
    );
  }

  if (tabStatus === "unsupported") {
    return (
      <main className="popup-state popup-state--empty">
        <div aria-hidden="true" className="popup-state__icon">
          <SunMoon size={24} />
        </div>
        <h1>{t("unsupportedTitle")}</h1>
        <p>{t("unsupportedMessage")}</p>
        <p className="popup-application-status popup-application-status--unsupported">
          {t("themeStatusUnsupported")}
        </p>
        <p className="popup-muted">{t("unsupportedHint")}</p>
      </main>
    );
  }

  if (status === "error" || !settings || !currentSite) {
    return (
      <main className="popup-state" role="alert">
        {t("settingsUnavailable")}
      </main>
    );
  }

  const config = resolveSettings(settings, currentSite.hostname, "free");
  const controlsDisabled = !settings.global.enabled;
  const isSiteDark = config.mode === "dark" || config.mode === "auto";
  const alreadyDark = themeStatus === "already-dark";
  const iconUrl = currentSite.tab.favIconUrl;
  const statusKey =
    alreadyDark && !isSiteDark
      ? "alreadyDarkMessage"
      : THEME_STATUS_LABELS[themeStatus];
  const stateClass =
    alreadyDark && !isSiteDark ? "already-dark" : isSiteDark ? "on" : "off";

  return (
    <main className="popup-shell">
      <header className="popup-header">
        <div className="popup-brand">
          <img
            alt=""
            aria-hidden="true"
            className="popup-brand__logo"
            src={chrome.runtime.getURL("icons/icon128.png")}
          />
          <span>{t("extensionName")}</span>
        </div>
      </header>

      <section
        aria-labelledby="current-site-title"
        className="popup-site-card ui-card"
      >
        <div className="popup-site-card__identity">
          <span aria-hidden="true" className="popup-favicon">
            {iconUrl ? <img alt="" src={iconUrl} /> : <SunMoon size={17} />}
          </span>
          <div className="popup-site-card__name">
            <h1 id="current-site-title">{t("currentSite")}</h1>
            <p title={currentSite.hostname}>{currentSite.hostname}</p>
          </div>
          <span className={`popup-state-pill popup-state-pill--${stateClass}`}>
            {t(isSiteDark ? "siteStateOn" : "siteStateOff")}
          </span>
        </div>
        {(alreadyDark ||
          themeStatus === "reload-required" ||
          themeStatus === "error") && (
          <p
            aria-live="polite"
            className="popup-site-card__state"
            role="status"
          >
            {t(statusKey)}
          </p>
        )}
        {themeStatus === "reload-required" && (
          <div className="popup-reload">
            <button
              className="ui-button ui-button--quiet"
              onClick={() => void reloadCurrentTab()}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={14} />
              {t("reloadTab")}
            </button>
            {reloadError && (
              <p className="popup-error" role="alert">
                {t("reloadFailed")}
              </p>
            )}
          </div>
        )}
      </section>

      <section aria-label={t("themeControls")} className="popup-controls">
        {controlsDisabled && (
          <p aria-live="polite" className="popup-inline-note">
            {t("globalDisabledNotice")}
          </p>
        )}
        <div className="popup-primary-toggle">
          <span aria-hidden="true" className="popup-primary-toggle__icon">
            <Moon size={18} />
          </span>
          <Switch
            checked={isSiteDark}
            disabled={controlsDisabled || (alreadyDark && !isSiteDark)}
            label={t("darkModeOnThisSite")}
            onChange={(enabled) => void setCurrentSiteDark(enabled)}
          />
          <span className="popup-primary-toggle__label">
            {t("darkModeOnThisSite")}
          </span>
        </div>
        <details className="popup-fine-tune">
          <summary>{t("fineTune")}</summary>
          <div className="popup-adjustments">
            <RangeControl
              description={t("brightnessDescription")}
              disabled={controlsDisabled || !isSiteDark}
              formatValue={(value) => t("valuePercent", String(value))}
              id="site-brightness"
              label={t("brightness")}
              maximum={120}
              minimum={60}
              onChange={(brightness) =>
                void updateCurrentSite({ enabled: true, brightness })
              }
              value={config.brightness}
            />
            <RangeControl
              description={t("contrastDescription")}
              disabled={controlsDisabled || !isSiteDark}
              formatValue={(value) => t("valuePercent", String(value))}
              id="site-contrast"
              label={t("contrast")}
              maximum={130}
              minimum={80}
              onChange={(contrast) =>
                void updateCurrentSite({ enabled: true, contrast })
              }
              value={config.contrast}
            />
            <button
              className="ui-button ui-button--quiet"
              disabled={controlsDisabled || !isSiteDark}
              onClick={() => void resetAdjustments()}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={14} />
              {t("resetAdjustments")}
            </button>
          </div>
        </details>
      </section>

      {writeFailed && (
        <p className="popup-error" role="alert">
          {t("settingsWriteFailed")}
        </p>
      )}
    </main>
  );
}
