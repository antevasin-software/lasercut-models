// Replaying the assembly steps. The model gives every panel in its assembled
// place; the steps say how parts move to get there. Working backwards from the
// end gives where each part is at the start of any step. The steps view and the
// steps check both read the steps through these functions, so they agree.
import type { AssemblyStep, Model, Vec3 } from './types.ts';

/** Index of the first step naming each panel: the step at which it appears. Panels no step names are missing. */
export function appearsAt(model: Model): Map<string, number> {
  const first = new Map<string, number>();
  model.steps.forEach((s, k) => {
    for (const id of s.panels) if (!first.has(id)) first.set(id, k);
  });
  return first;
}

const move = (s: AssemblyStep): Vec3 => [s.direction[0] * s.distance, s.direction[1] * s.distance, s.direction[2] * s.distance];

/**
 * Where a panel is at the start of step k (k = steps.length means finished),
 * as an offset from its assembled place: minus every move still to come.
 */
export function offsetAt(model: Model, panel: string, k: number): Vec3 {
  const off: Vec3 = [0, 0, 0];
  for (let j = k; j < model.steps.length; j++) {
    const s = model.steps[j];
    if (!s.panels.includes(panel)) continue;
    const m = move(s);
    off[0] -= m[0];
    off[1] -= m[1];
    off[2] -= m[2];
  }
  return off;
}

/** True if the panel is in view at the start of step k: it has appeared, or appears in this step. */
export function presentAt(appears: Map<string, number>, panel: string, k: number): boolean {
  const a = appears.get(panel);
  return a !== undefined && a <= k;
}
