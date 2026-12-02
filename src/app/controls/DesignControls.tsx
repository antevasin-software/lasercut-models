import type { Dispatch } from 'react';
import type { DesignSpec } from '../../core/types.ts';
import type { DesignAction } from '../state.ts';
import { SLIDERS } from './sliders.ts';
import { Slider } from './Slider.tsx';

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
}

export function DesignControls({ spec, dispatch }: Props) {
  return (
    <div className="design-controls">
      {SLIDERS.map((d) => (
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
      ))}
      <button type="button" className="reset" onClick={() => dispatch({ type: 'reset' })}>
        Back to the default design
      </button>
    </div>
  );
}
