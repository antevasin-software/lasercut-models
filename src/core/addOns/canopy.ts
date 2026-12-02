// Canopy: a small flat roof over the entrance, to keep rain off it. Design in
// docs/tray-canopy-addons.md.
//
//   - Two triangular brackets, one each side of the entrance, hook into slots in
//     the front wall with their heads pointing down: in from outside, held the
//     overhang higher, then slid down to lock, as the perch is.
//   - A flat plate lies on the brackets. A plain tab on top of each bracket goes
//     up through a slot in the plate, so the plate cannot slide; its weight keeps
//     it down, and keeps the brackets down.
//   - It goes on after the roof.
//
// Coordinates as for the house: x across, y front to back (0 at the front wall's
// outer face), z up (0 at the top face of the base).
import { HOOK, hookDepth, hookOutline, hookSlot } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { AssemblyStep, Hook, Panel, Pt, Vec3 } from '../types.ts';
import { rect } from '../vec.ts';

export const CANOPY = {
  min: 30,            // mm out from the front wall
  max: 80,
  gap: 10,            // underside of the plate above the top of the entrance
  holeWood: 7,        // wood between the entrance and the brackets' slots
  side: 10,           // plate past the outside of each bracket
  front: 8,           // plate past the front tip of each bracket
  bracketH: 30,       // height of the brackets at the wall
  bracketFoot: 8,     // width of the brackets' flat bottom
  tab: 10,            // length of the tab on top of each bracket
  wallGap: 0.5,       // plate stops this short of the front wall
} as const;

export const CANOPY_PANEL = {
  plate: 'canopy',
  bracket1: 'canopyBracket1',   // +x
  bracket2: 'canopyBracket2',   // -x
} as const;

export const CANOPY_IDS: string[] = Object.values(CANOPY_PANEL);

/** The house dimensions the canopy depends on. */
export type CanopyDims = Pick<GabledBoxDims, 't' | 'HW' | 'holeD' | 'holeFrac' | 'ov' | 'canopyD'>;

/** Where everything goes. */
export function canopyLayout(p: CanopyDims) {
  const { t } = p;
  const r = p.holeD / 2;
  const d = p.canopyD;
  const bx = r + CANOPY.holeWood + t / 2 + HOOK.clr / 2;         // bracket centre line, each side
  const half = bx + t / 2 + CANOPY.side;                         // plate half-width
  const zp = p.HW * p.holeFrac + r + CANOPY.gap;                 // plate underside
  const zc = zp - CANOPY.bracketH / 2;                           // bracket hook neck centre
  const dB = d - CANOPY.front;                                   // bracket length out from the wall
  const yTab = -(d + CANOPY.wallGap) / 2;                        // tab centre: the middle of the plate
  return { t, r, d, bx, half, zp, zc, dB, yTab };
}

/** Slots in the front wall for the brackets' hooks, in the front's coordinates (u = x, v = z). */
export function canopyWallSlots(p: CanopyDims): Pt[][] {
  const { t, bx, zc } = canopyLayout(p);
  const cl = HOOK.clr;
  const [z0, z1] = hookSlot(zc - HOOK.neck / 2, zc + HOOK.neck / 2, -1, p.ov);
  return [bx, -bx].map((x) => rect(x - t / 2 - cl / 2, z0, x + t / 2 + cl / 2, z1));
}

/** Bracket: u = y (0 at the wall, negative outside), v = z. */
function bracket(p: CanopyDims) {
  const { t, zp, zc, dB, yTab } = canopyLayout(p);
  const z0 = zp - CANOPY.bracketH;
  const tw = CANOPY.tab / 2;
  const pts: Pt[] = [[0, z0]];
  pts.push(...hookOutline([0, z0], [0, 1], zc - z0, -1, p.ov, t));   // into the wall, head points down
  pts.push([0, zp]);
  pts.push([yTab + tw, zp], [yTab + tw, zp + t], [yTab - tw, zp + t], [yTab - tw, zp]);   // tab up through the plate
  pts.push([-dB, zp], [-CANOPY.bracketFoot, z0]);
  return { outline: pts, holes: [], circles: [] };
}

/** Plate: u = x, v = y. Slots for the brackets' tabs. */
function plate(p: CanopyDims) {
  const { t, d, bx, half, yTab } = canopyLayout(p);
  const cl = HOOK.clr;
  const tw = CANOPY.tab / 2 + cl / 2;
  return {
    outline: rect(-half, -d, half, -CANOPY.wallGap),
    holes: [bx, -bx].map((x) => rect(x - t / 2 - cl / 2, yTab - tw, x + t / 2 + cl / 2, yTab + tw)),
    circles: [],
  };
}

export function canopyPanels(p: CanopyDims): Panel[] {
  const { t, bx, zp } = canopyLayout(p);
  const b = bracket(p);
  const y: Vec3 = [0, 1, 0];
  const z: Vec3 = [0, 0, 1];
  const x: Vec3 = [1, 0, 0];
  const frame = (origin: Vec3, a: Vec3, bb: Vec3, c: Vec3) => ({ origin, a, b: bb, c });
  return [
    { id: CANOPY_PANEL.plate, name: 'canopy', ...plate(p), frame: frame([0, 0, zp], x, y, z), explodeDir: [0, -2.6, 0.4] },
    { id: CANOPY_PANEL.bracket1, name: 'canopy bracket 1', ...b, frame: frame([bx - t / 2, 0, 0], y, z, x), explodeDir: [0, -1.8, 0] },
    { id: CANOPY_PANEL.bracket2, name: 'canopy bracket 2', ...structuredClone(b), frame: frame([-bx - t / 2, 0, 0], y, z, x), explodeDir: [0, -1.8, 0] },
  ];
}

export function canopyHooks(p: CanopyDims, front: string): Hook[] {
  const { zc } = canopyLayout(p);
  return [CANOPY_PANEL.bracket1, CANOPY_PANEL.bracket2].map((carrier) => (
    { carrier, receiver: front, neckCentre: [0, zc], outward: [1, 0], overhangDir: [0, -1], overhang: p.ov }));
}

/** The canopy's steps: after the roof. */
export function canopySteps(p: CanopyDims): AssemblyStep[] {
  const brackets = [CANOPY_PANEL.bracket1, CANOPY_PANEL.bracket2];
  return [
    { label: `Push the hooks of the two canopy brackets into the slots each side of the entrance, from outside, holding them ${p.ov} mm higher than they will finish.`,
      panels: brackets, kind: 'insert', direction: [0, 1, 0], distance: hookDepth(p.t) },
    { label: `Slide both brackets ${p.ov} mm down to lock them.`,
      panels: brackets, kind: 'slide', direction: [0, 0, -1], distance: p.ov },
    { label: 'Lay the canopy on the brackets, with the tabs on top of the brackets through its slots.',
      panels: [CANOPY_PANEL.plate], kind: 'insert', direction: [0, 0, -1], distance: p.t },
  ];
}

/** Areas and front-to-back centres, for the balance point. */
export function canopyMass(p: CanopyDims): [number, number][] {
  const { d, half, dB } = canopyLayout(p);
  return [[2 * half * d, -d / 2], [2 * dB * CANOPY.bracketH * 0.6, -dB / 3]];
}
