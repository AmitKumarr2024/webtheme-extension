interface RangeControlProps {
  id: string;
  label: string;
  description: string;
  value: number;
  minimum: number;
  maximum: number;
  disabled?: boolean;
  formatValue: (value: number) => string;
  onChange: (value: number) => void;
}

export function RangeControl({
  id,
  label,
  description,
  value,
  minimum,
  maximum,
  disabled = false,
  formatValue,
  onChange,
}: RangeControlProps) {
  const safeValue = Number.isFinite(value)
    ? Math.min(maximum, Math.max(minimum, value))
    : 100;

  return (
    <div className="range-control">
      <div className="range-control__header">
        <label className="range-control__label" htmlFor={id}>
          {label}
        </label>
        <output className="range-control__value" htmlFor={id}>
          {formatValue(safeValue)}
        </output>
      </div>
      <input
        aria-describedby={`${id}-description`}
        id={id}
        max={maximum}
        min={minimum}
        onChange={(event) => {
          const parsed = Number(event.currentTarget.value);
          onChange(
            Number.isFinite(parsed)
              ? Math.min(maximum, Math.max(minimum, parsed))
              : 100,
          );
        }}
        type="range"
        value={safeValue}
        disabled={disabled}
      />
      <span className="sr-only" id={`${id}-description`}>
        {description}
      </span>
    </div>
  );
}
