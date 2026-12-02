// The plain tabs under the side walls drop into the base slots, but only once the
// sides are pushed down: raised by the hook overhang, they must clear the base.
import { GABLED_BOX, PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { Assembly, f1 } from './geom.ts';

export function checkSideTabs(model: Model, d: GabledBoxDims): Warning[] {
  const asm = new Assembly(model, d.t);
  const out: Warning[] = [];
  const reach = GABLED_BOX.plainTab / 2 - 0.1;
  for (const sd of [PANEL.side1, PANEL.side2]) {
    const fits = d.sideY.every((yc) =>
      [-reach, reach].every((dy) => asm.slotGap(PANEL.base, asm.world(sd, [yc + dy, -d.t / 2])) > 0));
    if (!fits) {
      out.push({ severity: 'error', message: `The tabs under ${asm.panel(sd).name} do not line up with their slots in the base.`, panels: [sd, PANEL.base] });
    }
  }
  if (!(d.ov > d.t)) {
    out.push({
      severity: 'error',
      message: `The side walls are raised ${f1(d.ov)} mm during assembly, but their tabs are ${f1(d.t)} mm deep, so they would still be in the base slots and the base could not slide. The hook overhang must be more than the sheet thickness.`,
      panels: [PANEL.side1, PANEL.side2, PANEL.base],
    });
  }
  return out;
}
