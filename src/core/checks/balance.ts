// The hanging loop sits over the centre of mass, so the house hangs level. The
// loop is kept clear of the front and back walls, so when the weight sits too far
// forward or back (a long porch, say) it cannot reach and the house hangs tilted.
import { PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { f1 } from './geom.ts';

const TOLERANCE = 1.0;   // mm the loop may sit off the centre of mass; rounding alone moves it 0.05

export function checkBalance(_model: Model, d: GabledBoxDims): Warning[] {
  const off = d.loopY - d.massY;
  if (Math.abs(off) <= TOLERANCE) return [];
  return [{
    severity: 'caution',
    message: `The weight is centred ${f1(d.massY)} mm from the front, but the hanging loop can only go as far as ${f1(d.loopY)} mm, so the house will hang tilted ${off > 0 ? 'forwards' : 'backwards'}.`,
    panels: [PANEL.ridgeBeam],
  }];
}
