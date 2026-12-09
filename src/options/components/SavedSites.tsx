import { Search, ShieldCheck, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@shared/i18n";
import { resolveSettings } from "@shared/storage";
import { CURRENT_SCHEMA_VERSION } from "@shared/constants";
import { ModeSelector } from "@shared/ui/ModeSelector";
import type { GlobalSettings, SiteSettings } from "@shared/types";
import type { Plan } from "@shared/entitlement";

interface SavedSitesProps {
  global: GlobalSettings;
  plan: Plan;
  sites: Record<string, SiteSettings>;
  onModeChange: (hostname: string, mode: SiteSettings["mode"]) => void;
  onRemove: (hostname: string) => void;
  onRequestCssAccess?: (hostname: string) => void;
  onClear: () => Promise<boolean>;
}

export function SavedSites({
  global,
  plan,
  sites,
  onModeChange,
  onRemove,
  onRequestCssAccess,
  onClear,
}: SavedSitesProps) {
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const hosts = useMemo(
    () =>
      Object.keys(sites)
        .sort((left, right) => left.localeCompare(right))
        .filter((hostname) =>
          hostname
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
        ),
    [query, sites],
  );
  const hasSites = Object.keys(sites).length > 0;

  return (
    <section
      aria-labelledby="saved-sites-heading"
      className="options-card ui-card"
    >
      <div className="options-card__header">
        <div>
          <h2 id="saved-sites-heading">{t("savedSites")}</h2>
        </div>
        <span className="options-count">{Object.keys(sites).length}</span>
      </div>

      {hasSites && (
        <label className="options-search">
          <Search aria-hidden="true" size={16} />
          <input
            aria-label={t("searchSites")}
            className="ui-field"
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder={t("searchSites")}
            type="search"
            value={query}
          />
        </label>
      )}

      {!hasSites ? (
        <p className="options-empty">{t("noSavedSites")}</p>
      ) : hosts.length === 0 ? (
        <p className="options-empty">{t("noMatchingSites")}</p>
      ) : (
        <ul className="site-list">
          {hosts.map((hostname) => {
            const config = resolveSettings(
              { schemaVersion: CURRENT_SCHEMA_VERSION, global, sites },
              hostname,
              plan,
            );
            return (
              <li className="site-row" key={hostname}>
                <span className="site-row__hostname" title={hostname}>
                  {hostname}
                </span>
                <ModeSelector
                  disabled={!global.enabled}
                  label={t("siteModeFor", hostname)}
                  onChange={(mode) => onModeChange(hostname, mode)}
                  proEnabled={plan === "pro"}
                  value={config.mode}
                />
                {plan === "pro" &&
                  onRequestCssAccess &&
                  (sites[hostname].presetId ||
                    sites[hostname].backgroundColor ||
                    sites[hostname].textColor ||
                    sites[hostname].customCss) && (
                    <button
                      className="ui-button ui-button--quiet site-row__access"
                      onClick={() => onRequestCssAccess(hostname)}
                      type="button"
                    >
                      <ShieldCheck aria-hidden="true" size={14} />
                      {t("allowSiteStyleAccess", hostname)}
                    </button>
                  )}
                <button
                  aria-label={t("removeSite", hostname)}
                  className="ui-icon-button ui-button--danger"
                  onClick={() => onRemove(hostname)}
                  title={t("removeSite", hostname)}
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasSites && (
        <div className="options-card__footer">
          {!confirmClear ? (
            <button
              className="ui-button ui-button--quiet ui-button--danger"
              onClick={() => setConfirmClear(true)}
              type="button"
            >
              <Trash2 aria-hidden="true" size={14} />
              {t("clearAllSites")}
            </button>
          ) : (
            <div
              aria-label={t("confirmClearSites")}
              className="inline-confirm"
              role="group"
            >
              <p>{t("confirmClearSites")}</p>
              <button
                className="ui-button ui-button--danger"
                onClick={() => {
                  void onClear().then((saved) => {
                    if (saved) {
                      setConfirmClear(false);
                    }
                  });
                }}
                type="button"
              >
                {t("confirm")}
              </button>
              <button
                className="ui-button ui-button--quiet"
                onClick={() => setConfirmClear(false)}
                type="button"
              >
                {t("cancel")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
