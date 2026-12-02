// Outlines are closed, counter-clockwise and do not cross themselves; every slot
// and hole sits inside its panel with enough wood to the nearest edge, and
// enough wood between neighbouring cuts.
import type { Model, Panel, Pt, Warning } from '../types.ts';
import { area, bbox } from '../vec.ts';
import { crosses, edges, f1, inside, polyDistance, segDist } from './geom.ts';

export const MIN_WOOD = 6.0;   // minimum wood between an internal cut and an edge or another cut

/** Slots as they are, round holes as rings of points (as reference/check.py samples them). */
function cutsOf(panel: Panel, points: number, step: number): { label: string; pts: Pt[] }[] {
  const cuts = panel.holes.map((pts) => {
    const b = bbox(pts);
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0].sort((x, y) => x - y);
    return { label: `the ${f1(w)} × ${f1(h)} mm slot`, pts };
  });
  for (const { c: [cx, cy], r } of panel.circles) {
    const ring: Pt[] = [];
    for (let i = 0; i < points; i++) ring.push([cx + r * Math.cos(i * step), cy + r * Math.sin(i * step)]);
    cuts.push({ label: `the ${f1(2 * r)} mm hole`, pts: ring });
  }
  return cuts;
}

export function checkOutlines(model: Model): Warning[] {
  const out: Warning[] = [];
  for (const panel of model.panels) {
    const o = panel.outline;
    const err = (message: string) => out.push({ severity: 'error', message, panels: [panel.id] });
    if (!(area(o) > 0)) err(`The ${panel.name} outline runs clockwise or has no area.`);
    if (crosses(o)) err(`The ${panel.name} outline crosses itself.`);
    const dup = edges(o).findIndex(([u, v]) => Math.hypot(u[0] - v[0], u[1] - v[1]) <= 1e-6);
    if (dup >= 0) err(`The ${panel.name} outline repeats point ${dup + 1}.`);

    // Wood to the edge: the prototype's check, sampling circles at 51 points 1/8 radian apart.
    const sides = edges(o);
    for (const { label, pts } of cutsOf(panel, 51, 1 / 8)) {
      const outside = pts.filter((pt) => !inside(pt, o)).length;
      if (outside > 0) {
        err(`On the ${panel.name}, ${label} runs off the part.`);
        continue;
      }
      let gap = Infinity;
      for (const pt of pts) for (const [A, B] of sides) gap = Math.min(gap, segDist(pt, A, B));
      if (!(gap > MIN_WOOD - 0.1)) {
        err(`On the ${panel.name}, ${label} is ${f1(gap)} mm from the edge. Minimum is ${MIN_WOOD} mm.`);
      }
    }

    // Wood between cuts: not in the prototype, which never placed cuts near each other.
    const cuts = cutsOf(panel, 72, (2 * Math.PI) / 72);
    for (let i = 0; i < cuts.length; i++) {
      for (let j = i + 1; j < cuts.length; j++) {
        const gap = polyDistance(cuts[i].pts, cuts[j].pts);
        if (!(gap > MIN_WOOD - 0.1)) {
          const what = `${cuts[i].label} and ${cuts[j].label}`;
          err(gap === 0
            ? `On the ${panel.name}, ${what} overlap.`
            : `On the ${panel.name}, ${what} are ${f1(gap)} mm apart. Minimum is ${MIN_WOOD} mm.`);
        }
      }
    }
  }
  return out;
}
