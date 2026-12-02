// The ridge beam's tenons pass through the slots in both gables, and the loop
// hole sits clear above the roof.
import { PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { Assembly, f1, f2 } from './geom.ts';

export function checkRidgeBeam(model: Model, d: GabledBoxDims): Warning[] {
  const asm = new Assembly(model, d.t);
  const out: Warning[] = [];
  const beam = asm.panel(PANEL.ridgeBeam);
  for (const [g, y] of [[PANEL.front, d.t / 2], [PANEL.back, d.D - d.t / 2]] as const) {
    const margin = asm.slotGap(g, asm.world(PANEL.ridgeBeam, [y, (d.zs1 + d.zs2) / 2]));
    if (!(margin > 0)) {
      out.push({ severity: 'error', message: `The ridge beam's tenon misses its slot in the ${asm.panel(g).name} by ${f2(-margin)} mm.`, panels: [PANEL.ridgeBeam, g] });
    }
  }
  const loop = beam.circles[0];
  const roofTop = d.HP + d.t / Math.cos(d.th);
  if (!loop || !(loop.c[1] - loop.r > roofTop + 1)) {
    const clear = loop ? loop.c[1] - loop.r - roofTop : 0;
    out.push({ severity: 'error', message: `The hanging hole is ${f1(clear)} mm above the roof. It needs at least 1 mm.`, panels: [PANEL.ridgeBeam] });
  }
  return out;
}
