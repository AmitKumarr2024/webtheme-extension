import { CircleOff, LockKeyhole, Monitor, Moon, Sun } from "lucide-react";
import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { localizedMode, t } from "@shared/i18n";
import type { AppearanceMode } from "@shared/types";

const freeModes: {
  value: AppearanceMode;
  icon: typeof Sun;
}[] = [
  { value: "light", icon: Sun },
  { value: "dark", icon: Moon },
  { value: "auto", icon: Monitor },
  { value: "off", icon: CircleOff },
];
const proModes = [...freeModes, { value: "sepia" as const, icon: Sun }];

interface ModeSelectorProps {
  value: AppearanceMode;
  label: string;
  proEnabled?: boolean;
  includeAuto?: boolean;
  disabled?: boolean;
  onChange: (mode: AppearanceMode) => void;
}

export function ModeSelector({
  value,
  label,
  proEnabled = false,
  includeAuto = true,
  disabled = false,
  onChange,
}: ModeSelectorProps) {
  const modes = (__FREE_RELEASE__ ? freeModes : proModes).filter(
    (mode) => includeAuto || mode.value !== "auto",
  );
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const selectedIndex = modes.findIndex((mode) => mode.value === value);
  const indicatorIndex = Math.max(0, selectedIndex);

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % modes.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index + modes.length - 1) % modes.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = modes.length - 1;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      buttons.current[nextIndex]?.focus();
      onChange(modes[nextIndex].value);
    }
  }

  return (
    <div aria-label={label} className="mode-selector" role="radiogroup">
      <span
        aria-hidden="true"
        className="mode-selector__indicator"
        style={{
          transform: `translateX(calc(${indicatorIndex * 100}% + ${indicatorIndex * 3}px))`,
        }}
      />
      {modes.map(({ value: mode, icon: Icon }, index) => (
        <button
          aria-checked={mode === value}
          aria-label={
            !__FREE_RELEASE__ && mode === "sepia" && !proEnabled
              ? t("modeSepiaPro")
              : undefined
          }
          className="mode-selector__option"
          disabled={
            disabled || (!__FREE_RELEASE__ && mode === "sepia" && !proEnabled)
          }
          key={mode}
          onClick={() => onChange(mode)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          role="radio"
          tabIndex={mode === value ? 0 : -1}
          type="button"
        >
          <Icon aria-hidden="true" size={14} strokeWidth={2} />
          <span>{localizedMode(mode)}</span>
          {!__FREE_RELEASE__ && mode === "sepia" && !proEnabled && (
            <LockKeyhole aria-hidden="true" size={11} />
          )}
        </button>
      ))}
    </div>
  );
}
