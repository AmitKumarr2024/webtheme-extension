// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultSettings, resolveSettings } from "@shared/storage";
import { ProSiteControls } from "./ProSiteControls";
import { installChromeMock } from "../../test/chromeMock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Pro site controls", () => {
  it("shows locked controls and a calm upgrade state for Free", () => {
    installChromeMock();
    const settings = createDefaultSettings();
    render(
      <ProSiteControls
        config={resolveSettings(settings, "example.com", "free")}
        hostname="example.com"
        onSave={vi.fn(async () => true)}
        plan="free"
        site={{}}
      />,
    );

    expect(screen.getByText("Pro is coming soon")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Upgrade" })).not.toBeNull();
    expect(screen.getByLabelText("Background color").matches(":disabled")).toBe(
      true,
    );
    expect(screen.getByLabelText("Custom CSS").matches(":disabled")).toBe(true);
  });

  it("unlocks the Pro controls for a Pro plan", () => {
    installChromeMock();
    const settings = createDefaultSettings();
    render(
      <ProSiteControls
        config={resolveSettings(settings, "example.com", "pro")}
        hostname="example.com"
        onSave={vi.fn(async () => true)}
        plan="pro"
        site={{}}
      />,
    );

    expect(screen.getByLabelText("Background color").matches(":disabled")).toBe(
      false,
    );
    expect(screen.getByLabelText("Custom CSS").matches(":disabled")).toBe(
      false,
    );
    expect(screen.queryByRole("button", { name: "Upgrade" })).toBeNull();
  });
});
