// The side walls stop just under the roof, so once the roof is on they cannot
// lift far enough to unhook.
import { PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { f1 } from './geom.ts';

export function checkSideWallLift(_model: Model, d: GabledBoxDims): Warning[] {
  const underRoof = d.HW + d.edge * Math.tan(d.th);   // roof underside above the side wall
  const lift = underRoof - d.HS;
  if (d.HS < underRoof && lift < d.ov) return [];
  return [{
    severity: 'error',
    message: lift <= 0
      ? `The side walls are ${f1(-lift)} mm taller than the space under the roof.`
      : `The side walls can lift ${f1(lift)} mm under the roof, enough to unhook (${f1(d.ov)} mm).`,
    panels: [PANEL.side1, PANEL.side2],
  }];
}
