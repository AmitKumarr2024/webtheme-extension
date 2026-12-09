interface SwitchProps {
  checked: boolean;
  label: string;
  describedBy?: string;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({
  checked,
  label,
  describedBy,
  disabled = false,
  onChange,
}: SwitchProps) {
  return (
    <button
      aria-checked={checked}
      aria-describedby={describedBy}
      aria-label={label}
      className="ui-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
      role="switch"
      type="button"
    >
      <span aria-hidden="true" className="ui-switch__thumb" />
    </button>
  );
}
