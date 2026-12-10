import { LockKeyhole, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { UPGRADE_URL } from "@shared/constants";
import { t } from "@shared/i18n";
import { canUse, THEME_PRESETS, validateCustomCss } from "@shared/entitlement";
import { requestSiteStyleAccess } from "@shared/site-permissions";
import { RangeControl } from "./RangeControl";
import { ModeSelector } from "./ModeSelector";
import type { ThemeConfig, SiteSettings } from "@shared/types";
import type { Plan } from "@shared/entitlement";

interface ProSiteControlsProps {
  plan: Plan;
  hostname: string;
  site: SiteSettings;
  config: ThemeConfig;
  enabled?: boolean;
  onSave: (changes: Partial<SiteSettings>) => Promise<boolean>;
}

export function ProSiteControls({
  plan,
  hostname,
  site,
  config,
  enabled = true,
  onSave,
}: ProSiteControlsProps) {
  const [cssDraft, setCssDraft] = useState(site.customCss ?? "");
  const [cssError, setCssError] = useState("");
  const [upgradeMessage, setUpgradeMessage] = useState("");
  const proEnabled = canUse("themePresets", plan);
  const controlsEnabled = proEnabled && enabled;

  useEffect(() => {
    setCssDraft(site.customCss ?? "");
  }, [hostname, site.customCss]);

  function applyPreset(id: string): void {
    const preset = THEME_PRESETS.find((candidate) => candidate.id === id);
    if (!preset) {
      void saveSiteChanges({ presetId: undefined });
      return;
    }

    void saveSiteChanges({
      presetId: preset.id,
      mode: preset.config.mode,
      brightness: preset.config.brightness,
      contrast: preset.config.contrast,
      warmth: preset.config.warmth,
      backgroundColor: undefined,
      textColor: undefined,
    });
  }

  async function saveCss(): Promise<void> {
    try {
      const customCss = validateCustomCss(cssDraft);
      setCssError("");
      await saveSiteChanges({ customCss, customCssEnabled: true });
    } catch {
      setCssError(t("customCssInvalid"));
    }
  }

  async function saveSiteChanges(
    changes: Partial<SiteSettings>,
  ): Promise<boolean> {
    const customCss = changes.customCss ?? site.customCss;
    const customCssEnabled =
      changes.customCssEnabled ?? site.customCssEnabled !== false;
    const needsStyleAccess =
      (customCssEnabled && Boolean(customCss?.trim())) ||
      Boolean(changes.backgroundColor) ||
      Boolean(changes.textColor) ||
      Boolean(changes.presetId);

    if (needsStyleAccess) {
      try {
        const granted = await requestSiteStyleAccess(hostname);
        if (!granted) {
          setCssError(t("siteStylePermissionRequired"));
          return false;
        }
      } catch {
        setCssError(t("siteStylePermissionFailed"));
        return false;
      }
    }

    setCssError("");
    return onSave(changes);
  }

  function openUpgrade(): void {
    if (UPGRADE_URL) {
      window.open(UPGRADE_URL, "_blank", "noopener,noreferrer");
      return;
    }
    setUpgradeMessage(t("proComingSoon"));
  }

  return (
    <section
      aria-labelledby="pro-controls-heading"
      className="pro-card ui-card"
    >
      <div className="pro-card__heading">
        <span aria-hidden="true" className="pro-card__icon">
          {proEnabled ? <Sparkles size={16} /> : <LockKeyhole size={15} />}
        </span>
        <div>
          <h2 id="pro-controls-heading">{t("proFeatures")}</h2>
          <p>{t("proBenefit")}</p>
        </div>
        {!proEnabled && (
          <button className="pro-upgrade" onClick={openUpgrade} type="button">
            {t("upgrade")}
          </button>
        )}
      </div>

      <fieldset className="pro-controls" disabled={!controlsEnabled}>
        <div className="pro-field">
          <span>{t("themeMode")}</span>
          {config.mode === "auto" ? (
            <p className="pro-note">
              {t("followSystemThemeControlledGlobally")}
            </p>
          ) : (
            <ModeSelector
              disabled={!controlsEnabled}
              includeAuto={false}
              label={t("themeMode")}
              onChange={(mode) => void saveSiteChanges({ enabled: true, mode })}
              proEnabled={proEnabled}
              value={config.mode}
            />
          )}
        </div>
        <label className="pro-field">
          <span>{t("themePreset")}</span>
          <select
            className="ui-field"
            onChange={(event) => applyPreset(event.currentTarget.value)}
            value={site.presetId ?? ""}
          >
            <option value="">{t("presetNone")}</option>
            {THEME_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {t(preset.nameKey)}
              </option>
            ))}
          </select>
        </label>

        <div className="pro-colors">
          <label className="pro-field">
            <span>{t("backgroundColor")}</span>
            <input
              aria-label={t("backgroundColor")}
              className="pro-color"
              onChange={(event) =>
                void saveSiteChanges({
                  backgroundColor: event.currentTarget.value,
                })
              }
              type="color"
              value={config.backgroundColor ?? "#ffffff"}
            />
          </label>
          <label className="pro-field">
            <span>{t("textColor")}</span>
            <input
              aria-label={t("textColor")}
              className="pro-color"
              onChange={(event) =>
                void saveSiteChanges({ textColor: event.currentTarget.value })
              }
              type="color"
              value={config.textColor ?? "#171a2b"}
            />
          </label>
        </div>
        <p className="pro-note">{t("cssBestEffortNote")}</p>

        <RangeControlForWarmth config={config} onSave={onSave} />

        <div className="pro-css">
          <label className="pro-field" htmlFor="custom-site-css">
            <span>{t("customCss")}</span>
          </label>
          <p className="pro-note">{t("customCssDescription")}</p>
          <p className="pro-note">{t("siteStylePermissionHint")}</p>
          <textarea
            aria-describedby="custom-css-size"
            className="ui-field pro-css__editor"
            id="custom-site-css"
            maxLength={12_000}
            onChange={(event) => setCssDraft(event.currentTarget.value)}
            value={cssDraft}
          />
          <p className="pro-note" id="custom-css-size">
            {t("customCssSize")}
          </p>
          <div className="pro-css__actions">
            <label className="pro-css__toggle">
              <input
                checked={site.customCssEnabled !== false}
                onChange={(event) => {
                  void saveSiteChanges({
                    customCssEnabled: event.currentTarget.checked,
                  });
                }}
                type="checkbox"
              />
              {t("customCssEnabled")}
            </label>
            <button
              className="ui-button"
              onClick={() => void saveCss()}
              type="button"
            >
              {t("saveCustomCss")}
            </button>
          </div>
          <p aria-live="polite" className="pro-error" role="alert">
            {cssError}
          </p>
        </div>

        {site.presetId && (
          <button
            className="ui-button ui-button--quiet"
            onClick={() => applyPreset(site.presetId ?? "")}
            type="button"
          >
            {t("resetToPreset")}
          </button>
        )}
      </fieldset>

      {!proEnabled && (
        <p aria-live="polite" className="pro-coming-soon">
          {upgradeMessage || t("proComingSoon")}
        </p>
      )}
    </section>
  );
}

function RangeControlForWarmth({
  config,
  onSave,
}: Pick<ProSiteControlsProps, "config" | "onSave">) {
  return (
    <RangeControl
      description={t("warmthDescription")}
      formatValue={(value) => t("valuePercent", String(value))}
      id="site-warmth"
      label={t("warmth")}
      maximum={100}
      minimum={0}
      onChange={(warmth) => void onSave({ warmth })}
      value={config.warmth ?? 0}
    />
  );
}
