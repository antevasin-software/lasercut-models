// Reducer for the design spec. The spec is the whole design; the model is
// regenerated from it on every change.
import { defaultSpec } from '../core/templates/gabledBox.ts';
import type { DesignSpec } from '../core/types.ts';
import { sliderByKey, type SliderKey } from './controls/sliders.ts';

export type DesignAction =
  | { type: 'set'; key: SliderKey; value: number }
  | { type: 'bed'; width?: number; height?: number }
  | { type: 'load'; spec: DesignSpec }
  | { type: 'reset' };

export function designReducer(spec: DesignSpec, action: DesignAction): DesignSpec {
  switch (action.type) {
    case 'set': {
      const def = sliderByKey(action.key);
      if (def.disabled?.(spec)) return spec;
      const value = Math.min(def.max, Math.max(def.min, action.value));
      return def.get(spec) === value ? spec : def.set(spec, value);
    }
    case 'bed': {
      const width = action.width ?? spec.sheet.width;
      const height = action.height ?? spec.sheet.height;
      if (width === spec.sheet.width && height === spec.sheet.height) return spec;
      return { ...spec, sheet: { ...spec.sheet, width, height } };
    }
    case 'load':
      // A whole design, such as one drafted from a sketch. The bed stays the laser's.
      return { ...action.spec, sheet: spec.sheet };
    case 'reset':
      // The bed belongs to the laser, not the design: keep it.
      return { ...defaultSpec(), sheet: spec.sheet };
  }
}

export const initialSpec = defaultSpec;
