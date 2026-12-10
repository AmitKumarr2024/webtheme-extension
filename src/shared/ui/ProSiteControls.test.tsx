// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
    expect(screen.queryByRole("radio", { name: "Auto" })).toBeNull();
  });

  it("requests exact-site access before saving a Pro style", async () => {
    const user = userEvent.setup();
    const mock = installChromeMock();
    const onSave = vi.fn(async () => true);
    const settings = createDefaultSettings();
    render(
      <ProSiteControls
        config={resolveSettings(settings, "example.com", "pro")}
        hostname="example.com"
        onSave={onSave}
        plan="pro"
        site={{}}
      />,
    );

    fireEvent.change(screen.getByLabelText("Custom CSS"), {
      target: { value: "body { color: red; }" },
    });
    await user.click(screen.getByRole("button", { name: "Save CSS" }));

    expect(mock.chrome.permissions.request).toHaveBeenCalledWith({
      origins: ["http://example.com/*", "https://example.com/*"],
    });
    expect(onSave).toHaveBeenCalledWith({
      customCss: "body { color: red; }",
      customCssEnabled: true,
    });
  });

  it("does not save Pro CSS when the user denies site access", async () => {
    const user = userEvent.setup();
    const mock = installChromeMock();
    vi.mocked(mock.chrome.permissions.request).mockResolvedValue(false);
    const onSave = vi.fn(async () => true);
    const settings = createDefaultSettings();
    render(
      <ProSiteControls
        config={resolveSettings(settings, "example.com", "pro")}
        hostname="example.com"
        onSave={onSave}
        plan="pro"
        site={{}}
      />,
    );

    fireEvent.change(screen.getByLabelText("Custom CSS"), {
      target: { value: "body { color: red; }" },
    });
    await user.click(screen.getByRole("button", { name: "Save CSS" }));

    expect(
      await screen.findByText(
        "Site access was not granted. This change was not saved.",
      ),
    ).not.toBeNull();
    expect(onSave).not.toHaveBeenCalled();
  });
});
