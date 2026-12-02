// The perch needs room under the entrance: its slot sits a set distance under the
// hole, and needs the usual wood between it and the bottom edge of the front.
// The outline and hook checks catch the same thing, but in terms of slots; this
// says what to change.
import { perchLayout, PERCH, PERCH_PANEL } from '../addOns/perch.ts';
import { HOOK } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { Warning } from '../types.ts';
import { f1 } from './geom.ts';
import { MIN_WOOD } from './outlines.ts';

export function checkPerch(dims: GabledBoxDims): Warning[] {
  if (dims.perchL <= 0) return [];
  const { zc } = perchLayout(dims);
  const slotBottom = zc - HOOK.neck / 2 - HOOK.clr;
  if (slotBottom >= MIN_WOOD - 1e-9) return [];
  const holeBottom = dims.HW * dims.holeFrac - dims.holeD / 2;
  const needed = holeBottom - slotBottom + MIN_WOOD;
  return [{
    severity: 'error',
    message: `No room for the perch under the entrance: the bottom of the hole is ${f1(holeBottom)} mm above the floor, and the perch needs ${f1(needed)} mm (its slot sits ${PERCH.wood} mm under the hole). Raise the entrance, make it smaller, or take the perch off.`,
    panels: [PERCH_PANEL, 'front'],
  }];
}
