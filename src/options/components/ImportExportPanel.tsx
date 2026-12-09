import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { t } from "@shared/i18n";
import { parseImportedSettings } from "@shared/storage";
import type { SettingsData } from "@shared/types";

interface ImportExportPanelProps {
  settings: SettingsData;
  onImport: (settings: SettingsData) => Promise<boolean>;
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Settings file did not contain text."));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("Unable to read settings file."));
    };
    reader.readAsText(file);
  });
}

export function ImportExportPanel({
  settings,
  onImport,
}: ImportExportPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  function exportSettings(): void {
    const blob = new Blob([JSON.stringify(settings, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "appearance-customizer-settings.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function importSettings(file: File | undefined): Promise<void> {
    if (!file) {
      return;
    }

    try {
      const imported = parseImportedSettings(await readFileAsText(file));
      const saved = await onImport(imported);
      setMessage(saved ? t("importSuccess") : t("settingsWriteFailed"));
      setMessageIsError(!saved);
    } catch {
      setMessage(t("importInvalid"));
      setMessageIsError(true);
    } finally {
      if (fileInput.current) {
        fileInput.current.value = "";
      }
    }
  }

  return (
    <section
      aria-labelledby="import-export-heading"
      className="options-card ui-card"
    >
      <div className="options-card__header">
        <div>
          <h2 id="import-export-heading">{t("importExport")}</h2>
          <p>{t("importDescription")}</p>
        </div>
      </div>
      <div className="options-actions">
        <button className="ui-button" onClick={exportSettings} type="button">
          <Download aria-hidden="true" size={15} />
          {t("exportSettings")}
        </button>
        <label className="ui-button" htmlFor="settings-import">
          <Upload aria-hidden="true" size={15} />
          {t("browseFile")}
        </label>
        <input
          accept="application/json,.json"
          className="sr-only"
          id="settings-import"
          onChange={(event) => {
            void importSettings(event.currentTarget.files?.[0]);
          }}
          ref={fileInput}
          type="file"
        />
      </div>
      <p
        aria-live="polite"
        className={`import-message${messageIsError ? " import-message--error" : ""}`}
        role={messageIsError ? "alert" : "status"}
      >
        {message}
      </p>
    </section>
  );
}
