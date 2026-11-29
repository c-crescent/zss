import { useId } from 'react';

interface AmountPickerProps {
  max: number;
  value: number;
  onChange: (value: number) => void;
}

/**
 * Choose how many items to move: a slider (1 to max) plus a number box that
 * stays in sync with it. Typed numbers are kept between 1 and max.
 */
export function AmountPicker({ max, value, onChange }: AmountPickerProps) {
  const id = useId();
  const clamp = (n: number) => Math.min(max, Math.max(1, Math.round(n)));

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={`${id}-slider`} className="sr-only">
        Amount
      </label>
      <input
        id={`${id}-slider`}
        type="range"
        min={1}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="flex-1 accent-accent"
      />
      <label htmlFor={`${id}-number`} className="sr-only">
        Amount (number)
      </label>
      <input
        id={`${id}-number`}
        type="number"
        min={1}
        max={max}
        step={1}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(n)) onChange(clamp(n));
        }}
        className="w-14 rounded border border-line bg-surface px-1.5 py-0.5 text-right text-ink tabular-nums focus:border-accent focus:outline-none"
      />
      <span className="text-xs text-muted tabular-nums">/ {max}</span>
    </div>
  );
}
