import { useEffect, useId, useState } from 'react';

interface Props {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange(value: number): void;
}

/** A number box that lets the user clear it and type freely; only valid numbers are passed on. */
export function NumberField({ label, unit, value, min, max, step, onChange }: Props) {
  const id = useId();
  const [text, setText] = useState(String(value));
  // Follow the value when it changes from outside, without overwriting what is being typed.
  useEffect(() => {
    setText((t) => (Number(t) === value ? t : String(value)));
  }, [value]);
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isFinite(n) && n >= min && n <= max;
  return (
    <div className="number-field">
      <label htmlFor={id}>{label}</label>
      <span className={valid ? 'box' : 'box invalid'}>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={text}
          aria-invalid={!valid}
          onChange={(e) => {
            const t = e.currentTarget.value;
            setText(t);
            const v = Number(t);
            if (t.trim() !== '' && Number.isFinite(v) && v >= min && v <= max) onChange(v);
          }}
        />
        <span className="unit">{unit}</span>
      </span>
      {!valid && <span className="hint">{min} to {max} {unit}</span>}
    </div>
  );
}
