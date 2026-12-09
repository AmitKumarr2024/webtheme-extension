// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModeSelector } from "./ModeSelector";
import { RangeControl } from "./RangeControl";
import { installChromeMock } from "../../test/chromeMock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ModeSelector", () => {
  it("selects a mode and supports arrow-key navigation", async () => {
    installChromeMock();
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ModeSelector label="Appearance mode" onChange={onChange} value="auto" />,
    );

    const auto = screen.getByRole("radio", { name: "Auto" });
    auto.focus();
    await user.keyboard("{ArrowLeft}");

    expect(onChange).toHaveBeenCalledWith("dark");
    expect(document.activeElement).toBe(
      screen.getByRole("radio", { name: "Dark" }),
    );
  });
});

describe("RangeControl", () => {
  it("clamps slider changes to its configured range", () => {
    installChromeMock();
    const onChange = vi.fn();
    render(
      <RangeControl
        description="Adjust brightness."
        formatValue={(value) => `${value}%`}
        id="brightness"
        label="Brightness"
        maximum={120}
        minimum={60}
        onChange={onChange}
        value={100}
      />,
    );

    const slider = screen.getByRole("slider", { name: "Brightness" });
    fireEvent.change(slider, { target: { value: "999" } });

    expect(onChange).toHaveBeenCalledWith(120);
    expect(screen.getByText("100%")).not.toBeNull();
  });
});
