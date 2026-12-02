// Perch: a strip that sticks out of the front wall under the entrance hole.
// Design in docs/perch-addon.md.
//
//   - The strip stands on edge (its thickness across the house), so the bird
//     stands on its top edge, like a twig.
//   - Its inner end is a hook that goes through a slot in the front wall, under
//     the entrance hole, with its head pointing down. It goes in from outside,
//     held the overhang higher than it finishes, then slides down to lock.
//     Gravity keeps it there, as it keeps the roof on; a bird landing on it
//     only pushes it further home.
//   - It goes on last, after the roof, so it can be taken off and put back.
//
// Coordinates as for the house: x across, y front to back (0 at the front wall's
// outer face), z up (0 at the top face of the base).
import { HOOK, hookDepth, hookOutline, hookSlot } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { AssemblyStep, Hook, Panel, Pt } from '../types.ts';
import { rect } from '../vec.ts';

export const PERCH = {
  min: 20,            // mm out from the front wall
  max: 80,
  height: 14,         // strip height; the hook neck (8 mm) is centred on it
  wood: 7,            // wood kept between the entrance hole and the top of the slot
} as const;

export const PERCH_PANEL = 'perch';

/** The house dimensions the perch depends on. */
export type PerchDims = Pick<GabledBoxDims, 't' | 'HW' | 'holeD' | 'holeFrac' | 'ov' | 'perchL'>;

/** Where the perch goes: its hook's neck centre height zc, and the strip's top and bottom. */
export function perchLayout(p: PerchDims) {
  const zHole = p.HW * p.holeFrac;
  // The slot runs up from the neck by the overhang (the head goes in higher, then slides down).
  const slotAbove = HOOK.neck / 2 + p.ov + HOOK.slotExtra;
  const zc = zHole - p.holeD / 2 - PERCH.wood - slotAbove;
  return { zc, z0: zc - PERCH.height / 2, z1: zc + PERCH.height / 2, L: p.perchL };
}

/** The slot in the front wall, in the front's coordinates (u = x, v = z). */
export function perchSlot(p: PerchDims): Pt[] {
  const { zc } = perchLayout(p);
  const cl = HOOK.clr;
  const [z0, z1] = hookSlot(zc - HOOK.neck / 2, zc + HOOK.neck / 2, -1, p.ov);
  return rect(-p.t / 2 - cl / 2, z0, p.t / 2 + cl / 2, z1);
}

/** The perch strip: u = y (0 at the front wall's outer face, negative outside), v = z. */
export function perchPanel(p: PerchDims): Panel {
  const { zc, z0, z1, L } = perchLayout(p);
  const outline: Pt[] = [[-L, z0], [0, z0]];
  outline.push(...hookOutline([0, z0], [0, 1], zc - z0, -1, p.ov, p.t));   // into the house, head points down
  outline.push([0, z1], [-L, z1]);
  return {
    id: PERCH_PANEL, name: 'perch', outline, holes: [], circles: [],
    frame: { origin: [-p.t / 2, 0, 0], a: [0, 1, 0], b: [0, 0, 1], c: [1, 0, 0] },
    explodeDir: [0, -2, 0],   // out past the front wall, which moves out 1
  };
}

export function perchHook(p: PerchDims, front: string): Hook {
  const { zc } = perchLayout(p);
  return { carrier: PERCH_PANEL, receiver: front, neckCentre: [0, zc], outward: [1, 0], overhangDir: [0, -1], overhang: p.ov };
}

/** The perch's steps: the last two, after the roof. */
export function perchSteps(p: PerchDims): AssemblyStep[] {
  return [
    { label: `Push the hook on the end of the perch into the slot under the entrance hole, from outside, holding the perch ${p.ov} mm higher than it will finish.`,
      panels: [PERCH_PANEL], kind: 'insert', direction: [0, 1, 0], distance: hookDepth(p.t) },
    { label: `Slide the perch ${p.ov} mm down to lock it. Its weight keeps it there.`,
      panels: [PERCH_PANEL], kind: 'slide', direction: [0, 0, -1], distance: p.ov },
  ];
}

/** Area and front-to-back centre of the strip, for the balance point. */
export function perchMass(p: PerchDims): [number, number][] {
  return [[p.perchL * PERCH.height, -p.perchL / 2]];
}
