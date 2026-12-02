// Outlines are closed, counter-clockwise and do not cross themselves; every slot
// and hole sits inside its panel with enough wood to the nearest edge.
import type { Model, Pt, Warning } from '../types.ts';
import { area } from '../vec.ts';
import { crosses, edges, f1, inside, segDist } from './geom.ts';

export const MIN_WOOD = 6.0;   // minimum wood between an internal cut and the panel edge

export function checkOutlines(model: Model): Warning[] {
  const out: Warning[] = [];
  for (const panel of model.panels) {
    const o = panel.outline;
    const err = (message: string) => out.push({ severity: 'error', message, panels: [panel.id] });
    if (!(area(o) > 0)) err(`The ${panel.name} outline runs clockwise or has no area.`);
    if (crosses(o)) err(`The ${panel.name} outline crosses itself.`);
    const dup = edges(o).findIndex(([u, v]) => Math.hypot(u[0] - v[0], u[1] - v[1]) <= 1e-6);
    if (dup >= 0) err(`The ${panel.name} outline repeats point ${dup + 1}.`);
    const cuts: Pt[][] = [...panel.holes];
    for (const { c: [cx, cy], r } of panel.circles) {
      const ring: Pt[] = [];
      for (let i = 0; i < 51; i++) ring.push([cx + r * Math.cos(i / 8), cy + r * Math.sin(i / 8)]);
      cuts.push(ring);
    }
    const sides = edges(o);
    for (const h of cuts) {
      if (!h.every((pt) => inside(pt, o))) {
        err(`A cut on the ${panel.name} goes outside the part.`);
        continue;
      }
      let gap = Infinity;
      for (const pt of h) for (const [A, B] of sides) gap = Math.min(gap, segDist(pt, A, B));
      if (!(gap > MIN_WOOD - 0.1)) {
        err(`A cut on the ${panel.name} is ${f1(gap)} mm from the edge. Minimum is ${MIN_WOOD} mm.`);
      }
    }
  }
  return out;
}
