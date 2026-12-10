import { RotateCcw, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { usePlan } from "@shared/entitlement/usePlan";
import type { Plan } from "@shared/entitlement";
import { t } from "@shared/i18n";
import { createDefaultSettings, resolveSettings } from "@shared/storage";
import { Switch } from "@shared/ui/Switch";
import { useSettings } from "@shared/ui/useSettings";
import { requestSiteStyleAccess } from "@shared/site-permissions";
import { ImportExportPanel } from "./components/ImportExportPanel";
import { PlanCard } from "./components/PlanCard";
import { SavedSites } from "./components/SavedSites";
import type { SettingsData } from "@shared/types";
import { ProSiteControls } from "@shared/ui/ProSiteControls";

export default function App() {
  if (__FREE_RELEASE__) {
    return <OptionsContent plan="free" />;
  }
  return <ProOptionsContent />;
}

function ProOptionsContent() {
  const license = usePlan();
  return <OptionsContent plan={license.plan} />;
}

function OptionsContent({ plan }: { plan: Plan }) {
  const { settings, status, writeFailed, saveSettings } = useSettings();
  const [confirmReset, setConfirmReset] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [advancedHostname, setAdvancedHostname] = useState("");

  async function commit(next: SettingsData): Promise<boolean> {
    const saved = await saveSettings(next);
    setAnnouncement(saved ? t("settingsSaved") : "");
    return saved;
  }

  async function setFollowSystemTheme(enabled: boolean): Promise<void> {
    if (settings) {
      await commit({
        ...settings,
        global: {
          ...settings.global,
          defaultMode: enabled ? "auto" : "off",
        },
      });
    }
  }

  async function setGlobalEnabled(enabled: boolean): Promise<void> {
    if (settings) {
      await commit({
        ...settings,
        global: { ...settings.global, enabled },
      });
    }
  }

  async function setSiteEnabled(
    hostname: string,
    enabled: boolean,
  ): Promise<void> {
    if (!settings) {
      return;
    }
    const current = settings.sites[hostname] ?? {};
    const sites = { ...settings.sites };
    sites[hostname] = {
      ...current,
      enabled,
      ...(enabled ? { mode: "dark" } : {}),
    };
    await commit({ ...settings, sites });
  }

  async function saveAdvancedSiteChanges(
    hostname: string,
    changes: Partial<SettingsData["sites"][string]>,
  ): Promise<boolean> {
    if (!settings) {
      return false;
    }
    return commit({
      ...settings,
      sites: {
        ...settings.sites,
        [hostname]: { ...settings.sites[hostname], ...changes },
      },
    });
  }

  async function removeSite(hostname: string): Promise<void> {
    if (!settings) {
      return;
    }
    const sites = { ...settings.sites };
    delete sites[hostname];
    await commit({ ...settings, sites });
  }

  async function clearSiteSettings(): Promise<boolean> {
    if (!settings) {
      return false;
    }
    return commit({ ...settings, sites: {} });
  }

  async function resetEverything(): Promise<void> {
    if (await commit(createDefaultSettings())) {
      setConfirmReset(false);
    }
  }

  async function importSettings(imported: SettingsData): Promise<boolean> {
    return commit(imported);
  }

  async function requestSavedSiteStyleAccess(hostname: string): Promise<void> {
    try {
      const granted = await requestSiteStyleAccess(hostname);
      setAnnouncement(
        granted
          ? t("siteStylePermissionGranted", hostname)
          : t("siteStylePermissionDenied"),
      );
    } catch {
      setAnnouncement(t("siteStylePermissionFailed"));
    }
  }

  if (status === "loading") {
    return (
      <main className="options-state" role="status">
        {t("loading")}
      </main>
    );
  }

  if (status === "error" || !settings) {
    return (
      <main className="options-state" role="alert">
        {t("settingsUnavailable")}
      </main>
    );
  }

  const version = chrome.runtime.getManifest().version;
  const advancedHostnames = Object.keys(settings.sites).sort((a, b) =>
    a.localeCompare(b),
  );
  const selectedAdvancedHostname = advancedHostnames.includes(advancedHostname)
    ? advancedHostname
    : advancedHostnames[0];
  return (
    <main className="options-page">
      <header className="options-header">
        <div className="options-header__brand">
          <img
            alt=""
            aria-hidden="true"
            className="options-logo"
            src={chrome.runtime.getURL("icons/icon128.png")}
          />
          <div>
            <p className="options-eyebrow">{t("appName")}</p>
            <h1>{t("extensionName")}</h1>
          </div>
        </div>
        <p className="options-header__tagline">{t("optionsTagline")}</p>
      </header>

      <div aria-live="polite" className="sr-only" role="status">
        {announcement}
      </div>
      {writeFailed && (
        <p className="options-error" role="alert">
          {t("settingsWriteFailed")}
        </p>
      )}

      <section
        aria-labelledby="global-settings-heading"
        className="options-card ui-card"
      >
        <div className="options-card__header">
          <div>
            <h2 id="global-settings-heading">{t("globalSettings")}</h2>
            <p>{t("globalEnableDescription")}</p>
          </div>
          <Switch
            checked={settings.global.enabled}
            describedBy="global-enabled-description"
            label={t("globalEnable")}
            onChange={(enabled) => void setGlobalEnabled(enabled)}
          />
        </div>
        <span className="sr-only" id="global-enabled-description">
          {t("globalEnableDescription")}
        </span>
        <div className="options-global-mode">
          <div>
            <h3>{t("followSystemTheme")}</h3>
            <p>{t("followSystemThemeDescription")}</p>
          </div>
          <Switch
            checked={settings.global.defaultMode === "auto"}
            label={t("followSystemTheme")}
            onChange={(enabled) => void setFollowSystemTheme(enabled)}
          />
        </div>
      </section>

      {!__FREE_RELEASE__ && <PlanCard />}

      <SavedSites
        global={settings.global}
        onClear={clearSiteSettings}
        onEnabledChange={(hostname, enabled) =>
          void setSiteEnabled(hostname, enabled)
        }
        onRemove={(hostname) => void removeSite(hostname)}
        onRequestCssAccess={
          __FREE_RELEASE__
            ? undefined
            : (hostname) => void requestSavedSiteStyleAccess(hostname)
        }
        plan={plan}
        sites={settings.sites}
      />

      {!__FREE_RELEASE__ && (
        <details className="options-advanced options-card ui-card">
          <summary>{t("advanced")}</summary>
          {selectedAdvancedHostname ? (
            <>
              <label className="options-advanced__site">
                <span>{t("currentSite")}</span>
                <select
                  className="ui-field"
                  onChange={(event) =>
                    setAdvancedHostname(event.currentTarget.value)
                  }
                  value={selectedAdvancedHostname}
                >
                  {advancedHostnames.map((hostname) => (
                    <option key={hostname} value={hostname}>
                      {hostname}
                    </option>
                  ))}
                </select>
              </label>
              <ProSiteControls
                config={resolveSettings(
                  settings,
                  selectedAdvancedHostname,
                  plan,
                )}
                hostname={selectedAdvancedHostname}
                onSave={(changes) =>
                  saveAdvancedSiteChanges(selectedAdvancedHostname, changes)
                }
                plan={plan}
                site={settings.sites[selectedAdvancedHostname] ?? {}}
              />
            </>
          ) : (
            <p>{t("advancedSelectSiteHint")}</p>
          )}
        </details>
      )}

      <ImportExportPanel onImport={importSettings} settings={settings} />

      <section aria-labelledby="reset-heading" className="options-card ui-card">
        <div className="options-card__header options-card__header--reset">
          <div>
            <h2 id="reset-heading">{t("resetEverything")}</h2>
            <p>{t("resetDescription")}</p>
          </div>
          {!confirmReset && (
            <button
              className="ui-button ui-button--danger"
              onClick={() => setConfirmReset(true)}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={15} />
              {t("resetEverything")}
            </button>
          )}
        </div>
        {confirmReset && (
          <div
            aria-label={t("confirmResetEverything")}
            className="inline-confirm"
            role="group"
          >
            <p>{t("confirmResetEverything")}</p>
            <button
              className="ui-button ui-button--danger"
              onClick={() => void resetEverything()}
              type="button"
            >
              {t("resetNow")}
            </button>
            <button
              className="ui-button ui-button--quiet"
              onClick={() => setConfirmReset(false)}
              type="button"
            >
              {t("cancel")}
            </button>
          </div>
        )}
      </section>

      <section aria-labelledby="about-heading" className="options-about">
        <h2 id="about-heading">{t("about")}</h2>
        <p>{t("version", version)}</p>
        <p>
          <ShieldCheck aria-hidden="true" size={15} />
          {t("privacyStatement")}
        </p>
      </section>
    </main>
  );
}
