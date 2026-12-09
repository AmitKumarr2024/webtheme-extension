// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultSettings } from "@shared/storage";
import { ImportExportPanel } from "./ImportExportPanel";
import { installChromeMock } from "../../test/chromeMock";
import type { SettingsData } from "@shared/types";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderPanel(onImport: (settings: SettingsData) => Promise<boolean>) {
  installChromeMock();
  render(
    <ImportExportPanel
      onImport={onImport}
      settings={createDefaultSettings()}
    />,
  );
  return screen.getByLabelText("Choose a settings file");
}

describe("settings import", () => {
  it("imports a valid settings file after sanitization", async () => {
    const onImport = vi.fn(
      async (settings: SettingsData) => settings.schemaVersion === 2,
    );
    const input = renderPanel(onImport);
    const user = userEvent.setup();
    const file = new File(
      [
        JSON.stringify({
          schemaVersion: 2,
          global: { enabled: true, defaultMode: "dark" },
          sites: { "example.com": { mode: "light", brightness: 500 } },
        }),
      ],
      "settings.json",
      { type: "application/json" },
    );

    await user.upload(input, file);

    expect(await screen.findByText("Settings imported.")).not.toBeNull();
    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({
        sites: { "example.com": { mode: "light", brightness: 150 } },
      }),
    );
  });

  it("rejects malformed or malicious input without saving unsafe keys", async () => {
    const onImport = vi.fn(
      async (settings: SettingsData) => settings.schemaVersion === 2,
    );
    const input = renderPanel(onImport);
    const user = userEvent.setup();

    await user.upload(
      input,
      new File(["{not-json"], "broken.json", { type: "application/json" }),
    );
    expect((await screen.findByRole("alert")).textContent).toContain(
      "That file is invalid.",
    );
    expect(onImport).not.toHaveBeenCalled();

    await user.upload(
      input,
      new File(
        [
          '{"schemaVersion":2,"global":{"enabled":true,"defaultMode":"auto"},"sites":{"__proto__":{"polluted":true},"safe.example":{"mode":"dark"}}}',
        ],
        "hostile.json",
        { type: "application/json" },
      ),
    );
    expect(await screen.findByText("Settings imported.")).not.toBeNull();
    expect(onImport).toHaveBeenCalledTimes(1);
    const imported = onImport.mock.calls[0][0];
    expect(imported.sites).toEqual({ "safe.example": { mode: "dark" } });
    expect(Object.prototype).not.toHaveProperty("polluted");
  });
});
