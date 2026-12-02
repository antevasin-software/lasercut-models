import type { Dispatch } from 'react';
import type { DesignSpec } from '../../core/types.ts';
import type { DesignAction } from '../state.ts';
import { SLIDERS, type SliderDef } from './sliders.ts';
import { Slider } from './Slider.tsx';

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
}

export function DesignControls({ spec, dispatch }: Props) {
  const slider = (d: SliderDef) => (
    <Slider
      key={d.key}
      label={d.label}
      shown={d.show(spec)}
      value={d.get(spec)}
      min={d.min}
      max={d.max}
      step={d.step}
      disabled={d.disabled?.(spec)}
      onChange={(value) => dispatch({ type: 'set', key: d.key, value })}
    />
  );
  return (
    <div className="design-controls">
      {SLIDERS.filter((d) => !d.advanced).map(slider)}
      <details className="more-settings">
        <summary>More settings</summary>
        {SLIDERS.filter((d) => d.advanced).map(slider)}
      </details>
      <button type="button" className="reset" onClick={() => dispatch({ type: 'reset' })}>
        Back to the default design
      </button>
    </div>
  );
}
