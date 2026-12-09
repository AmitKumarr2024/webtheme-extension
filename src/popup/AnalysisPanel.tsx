import { Activity, ScanSearch, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "@shared/i18n";
import {
  PAGE_ANALYSIS_PORT,
  type AnalysisPortCommand,
  type AnalysisPortEvent,
  type PageAnalysisSnapshot,
} from "../content/analysis/types";

type ConnectionState = "connecting" | "connected" | "unavailable";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAnalysisEvent(value: unknown): value is AnalysisPortEvent {
  if (!isRecord(value) || value.type !== "analysis:state") {
    return false;
  }
  const snapshot = value.snapshot;
  return (
    isRecord(snapshot) &&
    (snapshot.status === "idle" ||
      snapshot.status === "analyzing" ||
      snapshot.status === "ready" ||
      snapshot.status === "error") &&
    typeof snapshot.confidence === "number" &&
    typeof snapshot.progress === "number" &&
    typeof snapshot.inspected === "number" &&
    typeof snapshot.themeApplied === "boolean"
  );
}

export function AnalysisPanel({ tabId }: { tabId: number }) {
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [snapshot, setSnapshot] = useState<PageAnalysisSnapshot | null>(null);
  const [port, setPort] = useState<chrome.runtime.Port | null>(null);

  useEffect(() => {
    let active = true;
    let connectedPort: chrome.runtime.Port | undefined;

    try {
      connectedPort = chrome.tabs.connect(tabId, { name: PAGE_ANALYSIS_PORT });
      setPort(connectedPort);
      setConnection("connected");
      connectedPort.onMessage.addListener((message: unknown) => {
        if (active && isAnalysisEvent(message)) {
          setSnapshot(message.snapshot);
        }
      });
      connectedPort.onDisconnect.addListener(() => {
        if (active) {
          setPort(null);
          setConnection("unavailable");
        }
      });
      connectedPort.postMessage({ type: "analysis:state" });
    } catch {
      setPort(null);
      setConnection("unavailable");
    }

    return () => {
      active = false;
      connectedPort?.disconnect();
    };
  }, [tabId]);

  function send(command: AnalysisPortCommand): void {
    if (!port) {
      return;
    }
    try {
      port.postMessage(command);
    } catch {
      setConnection("unavailable");
      setPort(null);
    }
  }

  const analyzing = snapshot?.status === "analyzing";
  const categories = snapshot?.categoryCounts;
  const backgrounds = categories
    ? categories["main-background"] +
      categories["secondary-background"] +
      categories.surface
    : 0;
  const text = categories
    ? categories["primary-text"] +
      categories["secondary-text"] +
      categories.heading
    : 0;
  const controls = categories
    ? categories.link + categories.button + categories.input
    : 0;
  const visuals = categories
    ? categories.icon +
      categories.image +
      categories.video +
      categories.logo +
      categories.decorative
    : 0;

  return (
    <section
      aria-labelledby="analysis-heading"
      className="popup-analysis ui-card"
    >
      <header className="popup-analysis__header">
        <span aria-hidden="true" className="popup-analysis__icon">
          <ScanSearch size={16} />
        </span>
        <div>
          <h2 id="analysis-heading">{t("analysisTitle")}</h2>
          <p aria-live="polite">
            {connection === "connecting"
              ? t("analysisConnecting")
              : connection === "unavailable"
                ? t("analysisUnavailable")
                : analyzing
                  ? t("analysisRunning", String(snapshot.progress))
                  : snapshot?.status === "error"
                    ? t("analysisFailed")
                    : snapshot?.status === "ready"
                      ? t("analysisReady")
                      : t("analysisIdle")}
          </p>
        </div>
        <ShieldCheck
          aria-hidden="true"
          className="popup-analysis__privacy"
          size={16}
        />
      </header>

      <div className="popup-analysis__actions">
        <button
          aria-pressed={snapshot?.runMode === "quick"}
          disabled={connection !== "connected" || analyzing}
          onClick={() => send({ type: "analysis:run", mode: "quick" })}
          type="button"
        >
          <Zap aria-hidden="true" size={14} />
          {t("analysisQuick")}
        </button>
        <button
          aria-pressed={snapshot?.runMode === "deep"}
          disabled={connection !== "connected" || analyzing}
          onClick={() => send({ type: "analysis:run", mode: "deep" })}
          type="button"
        >
          <ScanSearch aria-hidden="true" size={14} />
          {t("analysisDeep")}
        </button>
      </div>

      {analyzing && (
        <div
          aria-label={t("analysisProgress")}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={snapshot.progress}
          className="popup-analysis__progress"
          role="progressbar"
        >
          <span style={{ width: `${snapshot.progress}%` }} />
        </div>
      )}

      {snapshot?.status === "ready" && (
        <>
          <div className="popup-analysis__metrics">
            <span>{t("analysisBackgrounds", String(backgrounds))}</span>
            <span>{t("analysisText", String(text))}</span>
            <span>{t("analysisControls", String(controls))}</span>
            <span>{t("analysisVisuals", String(visuals))}</span>
          </div>
          <div className="popup-analysis__confidence">
            <span>{t("analysisConfidence", String(snapshot.confidence))}</span>
            <span>{t("analysisScanned", String(snapshot.inspected))}</span>
          </div>
          {snapshot.themeMap && (
            <div
              aria-label={t("analysisThemeMap")}
              className="popup-analysis__map"
            >
              <span
                aria-label={t("analysisBackgroundColor")}
                style={{ backgroundColor: snapshot.themeMap.background }}
                title={snapshot.themeMap.background}
              />
              <span
                aria-label={t("analysisSurfaceColor")}
                style={{ backgroundColor: snapshot.themeMap.surface }}
                title={snapshot.themeMap.surface}
              />
              <span
                aria-label={t("analysisTextColor")}
                style={{ backgroundColor: snapshot.themeMap.primaryText }}
                title={snapshot.themeMap.primaryText}
              />
              <span
                aria-label={t("analysisLinkColor")}
                style={{ backgroundColor: snapshot.themeMap.link }}
                title={snapshot.themeMap.link}
              />
              <span>
                {t(
                  snapshot.themeApplied ? "analysisApplied" : "analysisPreview",
                )}
              </span>
              <Sparkles aria-hidden="true" size={14} />
            </div>
          )}
          {snapshot.themeMap && (
            <p className="popup-analysis__details">
              {t("analysisDetails", [
                String(snapshot.metrics.typographySamples),
                String(snapshot.metrics.uniqueFontFamilies),
                String(snapshot.metrics.headingLevels),
                String(snapshot.metrics.gradientBackgrounds),
                String(snapshot.metrics.formControls),
                String(snapshot.metrics.svgSamples),
                String(snapshot.metrics.openShadowRoots),
              ])}
            </p>
          )}
          {snapshot.diagnostics.length > 0 && (
            <details className="popup-analysis__diagnostics">
              <summary>
                {t("analysisDiagnostics", String(snapshot.diagnostics.length))}
              </summary>
              <ul>
                {snapshot.diagnostics.map((item) => (
                  <li key={item.sampleId}>
                    <div className="popup-analysis__diagnostic-heading">
                      <code>{item.element}</code>
                      <span>{item.detectedRole}</span>
                      <span>{item.confidence}%</span>
                      <span>
                        {t(
                          item.action === "recolor"
                            ? "analysisActionChanged"
                            : "analysisActionPreserved",
                        )}
                      </span>
                    </div>
                    <p>{item.reason}</p>
                    <div className="popup-analysis__diagnostic-colors">
                      <span>
                        {t("analysisOriginalBackground")}
                        <i
                          aria-label={item.originalBackground ?? ""}
                          style={{
                            backgroundColor:
                              item.originalBackground ?? "transparent",
                          }}
                          title={item.originalBackground ?? ""}
                        />
                      </span>
                      {item.effectiveBackground && (
                        <span>
                          {t("analysisEffectiveBackground")}
                          <i
                            aria-label={item.effectiveBackground}
                            style={{
                              backgroundColor: item.effectiveBackground,
                            }}
                            title={item.effectiveBackground}
                          />
                        </span>
                      )}
                      <span>
                        {t("analysisOriginalText")}
                        <i
                          aria-label={item.originalText ?? ""}
                          style={{
                            backgroundColor: item.originalText ?? "transparent",
                          }}
                          title={item.originalText ?? ""}
                        />
                      </span>
                      {item.selectedThemeBackground && (
                        <span>
                          {t("analysisThemeBackground")}
                          <i
                            aria-label={item.selectedThemeBackground}
                            style={{
                              backgroundColor: item.selectedThemeBackground,
                            }}
                            title={item.selectedThemeBackground}
                          />
                        </span>
                      )}
                      {item.selectedThemeText && (
                        <span>
                          {t("analysisThemeText")}
                          <i
                            aria-label={item.selectedThemeText}
                            style={{
                              backgroundColor: item.selectedThemeText,
                            }}
                            title={item.selectedThemeText}
                          />
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <label className="popup-analysis__adaptive">
        <input
          checked={snapshot?.adaptive ?? false}
          disabled={connection !== "connected" || analyzing}
          onChange={(event) =>
            send({
              type: "analysis:adaptive",
              enabled: event.currentTarget.checked,
            })
          }
          type="checkbox"
        />
        <Activity aria-hidden="true" size={14} />
        {t("analysisAdaptive")}
      </label>
      <p className="popup-analysis__privacy-note">{t("analysisPrivacy")}</p>
    </section>
  );
}
