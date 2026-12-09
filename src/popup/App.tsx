import { ArrowUpRight, Command, Copy, RotateCcw, SunMoon } from "lucide-react";
import { useEffect, useState } from "react";
import type { Plan } from "@shared/entitlement";
import { usePlan } from "@shared/entitlement/usePlan";
import { localizedMode, t } from "@shared/i18n";
import { resolveSettings } from "@shared/storage";
import { ModeSelector } from "@shared/ui/ModeSelector";
import { ProSiteControls } from "@shared/ui/ProSiteControls";
import { RangeControl } from "@shared/ui/RangeControl";
import { Switch } from "@shared/ui/Switch";
import { useSettings } from "@shared/ui/useSettings";
import type { SiteSettings } from "@shared/types";

const SHORTCUTS_URL = "chrome://extensions/shortcuts";

interface CurrentSite {
  tab: chrome.tabs.Tab;
  hostname: string;
}

type TabStatus = "loading" | "ready" | "unsupported";

function getSupportedHostname(tabUrl: string): string | undefined {
  let url: URL;
  try {
    url = new URL(tabUrl);
  } catch {
    return undefined;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return undefined;
  }

  const isWebStore =
    url.hostname === "chromewebstore.google.com" ||
    (url.hostname === "chrome.google.com" &&
      url.pathname.startsWith("/webstore"));
  const isPdf = url.pathname.toLowerCase().endsWith(".pdf");
  return isWebStore || isPdf ? undefined : url.hostname.toLowerCase();
}

export default function App() {
  if (__FREE_RELEASE__) {
    return <PopupContent plan="free" />;
  }
  return <ProPopupContent />;
}

function ProPopupContent() {
  const license = usePlan();
  return <PopupContent plan={license.plan} />;
}

function PopupContent({ plan }: { plan: Plan }) {
  const { settings, status, writeFailed, saveSettings } = useSettings();
  const [currentSite, setCurrentSite] = useState<CurrentSite | null>(null);
  const [tabStatus, setTabStatus] = useState<TabStatus>("loading");
  const [shortcut, setShortcut] = useState("");
  const [showCopyFallback, setShowCopyFallback] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [faviconFailed, setFaviconFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void chrome.tabs
      .query({ active: true, currentWindow: true })
      .then((tabs) => {
        if (!active) {
          return;
        }
        const tab = tabs[0];
        if (!tab?.url) {
          setTabStatus("unsupported");
          return;
        }

        const hostname = getSupportedHostname(tab.url);
        if (!hostname) {
          setTabStatus("unsupported");
          return;
        }

        setCurrentSite({ tab, hostname });
        setFaviconFailed(false);
        setTabStatus("ready");
      })
      .catch(() => {
        if (active) {
          setTabStatus("unsupported");
        }
      });

    void chrome.commands
      .getAll()
      .then((commands) => {
        if (active) {
          setShortcut(
            commands.find((command) => command.name === "toggle-site-theme")
              ?.shortcut ?? "",
          );
        }
      })
      .catch(() => {
        if (active) {
          setShortcut("");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function saveGlobalEnabled(enabled: boolean): Promise<void> {
    if (!settings) {
      return;
    }
    await saveSettings({
      ...settings,
      global: { ...settings.global, enabled },
    });
  }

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

  async function saveMode(mode: SiteSettings["mode"]): Promise<void> {
    if (mode && (mode !== "sepia" || plan === "pro")) {
      await updateCurrentSite({ enabled: true, mode });
    }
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

  async function resetToGlobalDefault(): Promise<void> {
    if (!settings || !currentSite) {
      return;
    }
    const sites = { ...settings.sites };
    delete sites[currentSite.hostname];
    await saveSettings({ ...settings, sites });
  }

  async function openShortcutSettings(): Promise<void> {
    try {
      await chrome.tabs.create({ url: SHORTCUTS_URL });
    } catch {
      setShowCopyFallback(true);
    }
  }

  async function copyShortcutAddress(): Promise<void> {
    try {
      await navigator.clipboard.writeText(SHORTCUTS_URL);
      setCopyStatus(t("shortcutAddressCopied"));
    } catch {
      setShowCopyFallback(true);
      setCopyStatus(t("shortcutAddressCopyFailed"));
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

  const config = resolveSettings(settings, currentSite.hostname, plan);
  const siteSettings = settings.sites[currentSite.hostname] ?? {};
  const controlsDisabled = !settings.global.enabled;
  const proEnabled = plan === "pro";
  const iconUrl =
    currentSite.tab.favIconUrl && !faviconFailed
      ? currentSite.tab.favIconUrl
      : undefined;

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
        <Switch
          checked={settings.global.enabled}
          label={t("globalEnable")}
          onChange={(enabled) => void saveGlobalEnabled(enabled)}
        />
      </header>

      <section
        aria-labelledby="current-site-title"
        className="popup-site-card ui-card"
      >
        <div className="popup-site-card__identity">
          <span aria-hidden="true" className="popup-favicon">
            {iconUrl ? (
              <img
                alt=""
                onError={() => setFaviconFailed(true)}
                src={iconUrl}
              />
            ) : (
              <SunMoon size={17} />
            )}
          </span>
          <div className="popup-site-card__name">
            <h1 id="current-site-title">{t("currentSite")}</h1>
            <p title={currentSite.hostname}>{currentSite.hostname}</p>
          </div>
          <span className={`popup-state-pill popup-state-pill--${config.mode}`}>
            {localizedMode(config.mode)}
          </span>
        </div>
        <p aria-live="polite" className="popup-site-card__state">
          {t("siteState", localizedMode(config.mode))}
        </p>
      </section>

      <section aria-label={t("themeControls")} className="popup-controls">
        <p aria-live="polite" className="popup-inline-note">
          {controlsDisabled ? t("globalDisabledNotice") : ""}
        </p>
        <div className="popup-section-heading">
          <h2>{t("modeLabel")}</h2>
        </div>
        <ModeSelector
          disabled={controlsDisabled}
          label={t("modeLabel")}
          onChange={(mode) => void saveMode(mode)}
          proEnabled={proEnabled}
          value={config.mode}
        />

        <div className="popup-adjustments">
          <RangeControl
            description={t("brightnessDescription")}
            disabled={controlsDisabled}
            formatValue={(value) => t("valuePercent", String(value))}
            id="site-brightness"
            label={t("brightness")}
            maximum={proEnabled ? 150 : 120}
            minimum={proEnabled ? 30 : 60}
            onChange={(brightness) =>
              void updateCurrentSite({ enabled: true, brightness })
            }
            value={config.brightness}
          />
          <RangeControl
            description={t("contrastDescription")}
            disabled={controlsDisabled}
            formatValue={(value) => t("valuePercent", String(value))}
            id="site-contrast"
            label={t("contrast")}
            maximum={proEnabled ? 150 : 130}
            minimum={proEnabled ? 50 : 80}
            onChange={(contrast) =>
              void updateCurrentSite({ enabled: true, contrast })
            }
            value={config.contrast}
          />
        </div>
        <div className="popup-actions">
          <button
            className="ui-button ui-button--quiet"
            disabled={controlsDisabled}
            onClick={() => void resetAdjustments()}
            type="button"
          >
            <RotateCcw aria-hidden="true" size={14} />
            {t("resetAdjustments")}
          </button>
          <button
            className="ui-button ui-button--quiet"
            disabled={controlsDisabled}
            onClick={() => void resetToGlobalDefault()}
            type="button"
          >
            {t("useGlobalDefault")}
          </button>
        </div>
      </section>

      {!__FREE_RELEASE__ && (
        <ProSiteControls
          config={config}
          enabled={!controlsDisabled}
          hostname={currentSite.hostname}
          onSave={updateCurrentSite}
          plan={plan}
          site={siteSettings}
        />
      )}

      <section aria-labelledby="shortcut-heading" className="popup-shortcut">
        <div aria-hidden="true" className="popup-shortcut__icon">
          <Command size={16} />
        </div>
        <div className="popup-shortcut__copy">
          <h2 id="shortcut-heading">{t("shortcutTitle")}</h2>
          <p>{shortcut || t("shortcutNotSet")}</p>
          <p className="popup-shortcut__note">{t("shortcutAddressNote")}</p>
        </div>
        <button
          aria-label={t("openShortcutSettings")}
          className="ui-icon-button"
          onClick={() => void openShortcutSettings()}
          title={t("openShortcutSettings")}
          type="button"
        >
          <ArrowUpRight aria-hidden="true" size={16} />
        </button>
        <button
          aria-label={t("copyShortcutAddress")}
          className="ui-icon-button"
          onClick={() => void copyShortcutAddress()}
          title={t("copyShortcutAddress")}
          type="button"
        >
          <Copy aria-hidden="true" size={15} />
        </button>
        {showCopyFallback && (
          <code className="popup-shortcut__address">{SHORTCUTS_URL}</code>
        )}
        <p aria-live="polite" className="sr-only">
          {copyStatus}
        </p>
      </section>

      {writeFailed && (
        <p className="popup-error" role="alert">
          {t("settingsWriteFailed")}
        </p>
      )}

      <footer className="popup-footer">
        <span>{t("privacyStatement")}</span>
        <a
          href={chrome.runtime.getURL("options/index.html")}
          rel="noreferrer"
          target="_blank"
        >
          {t("optionsLink")}
          <ArrowUpRight aria-hidden="true" size={13} />
        </a>
      </footer>
    </main>
  );
}
