import { BadgeCheck, KeyRound, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { UPGRADE_URL } from "@shared/constants";
import { LocalMockProvider } from "@shared/entitlement";
import { t } from "@shared/i18n";
import { usePlan } from "@shared/entitlement/usePlan";
import type { Plan } from "@shared/entitlement";

const provider = new LocalMockProvider();

export function PlanCard() {
  const license = usePlan();
  const [key, setKey] = useState("");
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  async function activate(): Promise<void> {
    if (!key.trim()) {
      setMessage(t("licenseKeyRequired"));
      setMessageIsError(true);
      return;
    }

    try {
      await provider.activate(key);
      setKey("");
      setMessage(t("licenseActivated"));
      setMessageIsError(false);
    } catch {
      setMessage(
        import.meta.env.PROD
          ? t("licenseActivationUnavailable")
          : t("licenseInvalid"),
      );
      setMessageIsError(true);
    }
  }

  async function setDevelopmentPlan(plan: Plan): Promise<void> {
    try {
      await provider.setDevelopmentPlan(plan);
      setMessage(
        plan === "pro" ? t("licenseActivated") : t("licenseDeactivated"),
      );
      setMessageIsError(false);
    } catch {
      setMessage(t("settingsWriteFailed"));
      setMessageIsError(true);
    }
  }

  async function deactivate(): Promise<void> {
    try {
      await provider.deactivate();
      setMessage(t("licenseDeactivated"));
      setMessageIsError(false);
    } catch {
      setMessage(t("settingsWriteFailed"));
      setMessageIsError(true);
    }
  }

  function openUpgrade(): void {
    if (UPGRADE_URL) {
      window.open(UPGRADE_URL, "_blank", "noopener,noreferrer");
      return;
    }
    setMessage(t("proComingSoon"));
    setMessageIsError(false);
  }

  return (
    <section aria-labelledby="plan-heading" className="options-card ui-card">
      <div className="options-card__header">
        <div>
          <h2 id="plan-heading">{t("plan")}</h2>
          <p>
            {license.plan === "pro"
              ? t("proPlanSummary")
              : t("freePlanSummary")}
          </p>
        </div>
        <span className={`plan-badge plan-badge--${license.plan}`}>
          {license.plan === "pro" ? (
            <BadgeCheck aria-hidden="true" size={15} />
          ) : (
            <LockKeyhole aria-hidden="true" size={14} />
          )}
          {license.plan === "pro" ? t("proPlan") : t("freePlan")}
        </span>
      </div>

      <div className="plan-license">
        <label className="pro-field" htmlFor="license-key">
          <span>{t("licenseKey")}</span>
        </label>
        <div className="plan-license__form">
          <KeyRound aria-hidden="true" size={16} />
          <input
            autoComplete="off"
            className="ui-field"
            id="license-key"
            onChange={(event) => setKey(event.currentTarget.value)}
            placeholder={t("licenseKeyPlaceholder")}
            spellCheck={false}
            type="text"
            value={key}
          />
          {license.plan === "free" ? (
            <button
              className="ui-button ui-button--primary"
              onClick={() => void activate()}
              type="button"
            >
              {t("activateLicense")}
            </button>
          ) : (
            <button
              className="ui-button"
              onClick={() => void deactivate()}
              type="button"
            >
              {t("deactivateLicense")}
            </button>
          )}
        </div>
        <p className="plan-note">{t("licenseKeyHint")}</p>
        <p
          aria-live="polite"
          className={`plan-message${messageIsError ? " plan-message--error" : ""}`}
          role={messageIsError ? "alert" : "status"}
        >
          {message}
        </p>
      </div>

      {import.meta.env.DEV && (
        <div
          className="dev-plan-switch"
          data-testid="WEBPAGE_BULB_DEV_PLAN_SWITCH"
        >
          <div>
            <h3>{t("devPlanSwitch")}</h3>
            <p>{t("devPlanSwitchHint")}</p>
          </div>
          <div className="dev-plan-switch__actions">
            <button
              className="ui-button"
              onClick={() => void setDevelopmentPlan("free")}
              type="button"
            >
              {t("setFreePlan")}
            </button>
            <button
              className="ui-button"
              onClick={() => void setDevelopmentPlan("pro")}
              type="button"
            >
              {t("setProPlan")}
            </button>
          </div>
        </div>
      )}

      {license.plan === "free" && (
        <div className="plan-upgrade">
          <div>
            <p>{t("proBenefit")}</p>
            <button
              className="ui-button ui-button--quiet"
              onClick={openUpgrade}
              type="button"
            >
              {t("upgrade")}
            </button>
          </div>
          <p className="plan-note">{t("proComingSoon")}</p>
        </div>
      )}
      <p className="plan-note plan-note--footer">{t("comingSoonNote")}</p>
    </section>
  );
}
