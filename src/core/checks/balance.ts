// The hanging loop sits over the balance point, so the house hangs level. The
// loop is kept clear of the front and back walls, so when the weight sits too far
// forward or back (a long porch, say) it cannot reach and the house hangs tilted.
// With seed allowed for in a tray, the house tilts a little as the tray fills and
// empties; that is fine up to MAX_TILT either way.
import { trayCapacity, TRAY_IDS } from '../addOns/tray.ts';
import { hangTilt, PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { f1 } from './geom.ts';

const TOLERANCE = 1.0;   // mm the loop may sit off the balance point; rounding alone moves it 0.05
export const MAX_TILT = 5;   // degrees the house may tilt either way as a tray fills and empties

const tilt = (deg: number) => (Math.abs(deg) < 0.05 ? 'level' : `${f1(Math.abs(deg))}° ${deg > 0 ? 'forwards' : 'backwards'}`);

export function checkBalance(model: Model, d: GabledBoxDims): Warning[] {
  const off = d.loopY - d.massY;
  if (d.trayH > 0 && d.trayFill > 0) {
    const empty = hangTilt(d, model, 0);
    const full = hangTilt(d, model, 1);
    if (Math.max(Math.abs(empty), Math.abs(full)) <= MAX_TILT) return [];
    const grams = Math.round(trayCapacity(d) * d.trayFill);
    const reach = Math.abs(off) > TOLERANCE ? `, as the loop can only go as far as ${f1(d.loopY)} mm from the front` : '';
    return [{
      severity: 'caution',
      message: `Hanging from its loop, the house tilts ${tilt(empty)} with the tray empty and ${tilt(full)} with about ${grams} g of seed in it${reach}. Allow for less seed, or make the tray or porch smaller, to keep it within ${MAX_TILT}° of level.`,
      panels: [PANEL.ridgeBeam, ...TRAY_IDS],
    }];
  }
  if (Math.abs(off) <= TOLERANCE) return [];
  return [{
    severity: 'caution',
    message: `The weight is centred ${f1(d.massY)} mm from the front, but the hanging loop can only go as far as ${f1(d.loopY)} mm, so the house will hang tilted ${off > 0 ? 'forwards' : 'backwards'}.`,
    panels: [PANEL.ridgeBeam],
  }];
}
