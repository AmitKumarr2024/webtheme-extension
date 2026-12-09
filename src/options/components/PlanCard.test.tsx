// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanCard } from "./PlanCard";
import { installChromeMock } from "../../test/chromeMock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("plan and local license UI", () => {
  it("validates the license field and activates the local demo key", async () => {
    const mock = installChromeMock();
    const user = userEvent.setup();
    render(<PlanCard />);

    await user.click(await screen.findByRole("button", { name: "Activate" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Enter a license key first.",
    );
    expect(mock.getLicense()).toBeUndefined();

    await user.type(
      screen.getByRole("textbox", { name: "License key" }),
      "WEBPAGE-BULB-PRO",
    );
    await user.click(screen.getByRole("button", { name: "Activate" }));

    expect(
      await screen.findByText("Pro is active on this device."),
    ).not.toBeNull();
    expect(mock.getLicense()).toMatchObject({
      plan: "pro",
      key: "WEBPAGE-BULB-PRO",
    });
  });
});
