// Hook-and-slide joint: an L-shaped hook on one panel's edge, and the slot it
// goes through on the other. Sizes and rules are in docs/BUILD_BRIEF.md
// ("Design facts to carry over exactly"); do not change them without the brief.
import type { Pt } from '../types.ts';

export const HOOK = {
  neck: 8.0,          // neck width, passes through the receiving panel
  head: 5.0,          // head height beyond the receiving panel
  gap: 0.2,           // slack between the head and the panel face
  clr: 0.1,           // extra slot width, on top of the laser kerf
  chamfer: 1.5,       // head corner chamfer
  slotExtra: 0.3,     // slot length beyond the whole head
  ovWall: 6.0,        // overhang (= slide distance) for walls and base
  ovRoof: 4.0,        // overhang (= slide distance) for the roof
} as const;

export type HookDirection = 1 | -1;

/**
 * Outline points of a hook on an edge that starts at p0 and runs in direction u
 * (unit vector, counter-clockwise traversal). The neck is centred sc along the
 * edge; the head overhangs by ov towards +u (direction 1) or -u (direction -1).
 * t is the thickness of the panel the hook passes through.
 */
export function hookOutline(p0: Pt, u: Pt, sc: number, direction: HookDirection, ov: number, t: number): Pt[] {
  const n: Pt = [u[1], -u[0]];                // outward normal
  const h = HOOK.neck / 2;
  const r = HOOK.chamfer;
  const d0 = t + HOOK.gap;                    // underside of the head
  const d1 = d0 + HOOK.head;                  // top of the head
  let prof: Pt[] = [[-h, 0], [-h, d1 - r], [-h + r, d1], [h + ov - r, d1], [h + ov, d1 - r],
    [h + ov, d0], [h, d0], [h, 0]];
  if (direction < 0) prof = prof.slice().reverse().map(([s, d]): Pt => [-s, d]);
  return prof.map(([s, d]): Pt => [
    p0[0] + u[0] * (sc + s) + n[0] * d,
    p0[1] + u[1] * (sc + s) + n[1] * d,
  ]);
}

/**
 * Range along the slide axis of the slot for a hook whose neck ends up at lo..hi
 * and whose head overhangs towards +axis (1) or -axis (-1). The head goes in at
 * the far end of the slot, then the neck slides to the overhang end.
 */
export function hookSlot(lo: number, hi: number, direction: HookDirection, ov: number): [number, number] {
  const c = HOOK.clr;
  return direction < 0 ? [lo - c, hi + ov + HOOK.slotExtra] : [lo - ov - HOOK.slotExtra, hi + c];
}

/** How far a receiving panel travels to go fully onto a hook: through the sheet, the slack and the head. */
export function hookDepth(t: number): number {
  return t + HOOK.gap + HOOK.head;
}
