// Plinth: four strips under the base of the gabled box, so base and plinth read
// as one deep block. Design in docs/plinth-addon.md.
//
//   - The plinth front and back wrap the base's front and back edges, flush with
//     them, their tops level with the floor.
//   - The plinth sides sit under the base 6.5 mm in from its side edges: they hook
//     up through slots in the base, and a slot needs 6 mm of wood to the edge.
//   - Joints, in order: the sides hook up into the base and slide towards the back.
//     The front and back go onto hooks at the sides' ends and slide down to lock,
//     held there by gravity, as the roof is. Once on, the front and back sit
//     against the base's edges, so the sides can no longer slide back.
//
// Coordinates as for the house: x across, y front to back (0 at the front wall's
// outer face), z up (0 at the top face of the base). The base is z = -t to 0.
import { HOOK, hookDepth, hookOutline, hookSlot } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { AssemblyStep, Hook, Panel, Pt, Vec3 } from '../types.ts';

/** The house dimensions the plinth depends on. */
export type PlinthDims = Pick<GabledBoxDims, 't' | 'W' | 'D' | 'margin' | 'porch' | 'ov' | 'plinthH'>;
import { rect } from '../vec.ts';

export const PLINTH = {
  min: 25,            // mm below the base: room for a side hook with 6 mm of wood round its slot
  max: 80,
  sideInset: 6.5,     // side strips sit this far in from the base's side edges
  wood: 6.0,          // wood to keep round each slot in the front and back strips
} as const;

export const PLINTH_PANEL = {
  front: 'plinthFront',
  back: 'plinthBack',
  side1: 'plinthSide1',   // +x, under side 1
  side2: 'plinthSide2',   // -x
} as const;

export const PLINTH_IDS: string[] = Object.values(PLINTH_PANEL);

/** Where everything goes, from the house's dimensions and the plinth height H. */
export function plinthLayout(p: PlinthDims) {
  const { t } = p;
  const H = p.plinthH;
  const Xb = p.W / 2 + p.margin;                 // base side edge
  const Xs = Xb - PLINTH.sideInset - t;          // inner face of the +x plinth side
  const yF = -p.porch;                           // base front edge: the plinth front's inner face
  const yB = p.D + p.margin;                     // base back edge: the plinth back's inner face
  const zb = -t - H;                             // bottom of the plinth
  // Side-end hook: neck centre zc, with its slot (which runs down from the neck by the
  // overhang) keeping `wood` mm clear of the strip's bottom, and the neck top clear of the base.
  const h2 = HOOK.neck / 2;
  const lo = zb + h2 + HOOK.clr + HOOK.ovWall + HOOK.slotExtra + PLINTH.wood;
  const hi = -(h2 + HOOK.clr + PLINTH.wood);
  const zc = (lo + hi) / 2;
  const L = yB - yF;
  const hookY: [number, number] = [yF + 0.25 * L, yF + 0.75 * L];   // side hooks into the base
  return { t, H, Xb, Xs, yF, yB, zb, zc, L, hookY };
}

/** Slots in the base for the plinth sides' hooks, in base coordinates (u = x, v = y). */
export function plinthBaseSlots(p: PlinthDims): Pt[][] {
  const { t, Xs, hookY } = plinthLayout(p);
  const cl = HOOK.clr;
  const out: Pt[][] = [];
  for (const yh of hookY) {
    const [y0, y1] = hookSlot(yh - HOOK.neck / 2, yh + HOOK.neck / 2, 1, p.ov);
    out.push(rect(Xs - cl / 2, y0, Xs + t + cl / 2, y1));
    out.push(rect(-Xs - t - cl / 2, y0, -Xs + cl / 2, y1));
  }
  return out;
}

/** Front or back strip: u = x, v = z. Slots for the side strips' end hooks. */
function endStrip(p: PlinthDims) {
  const { t, Xb, Xs, zb, zc } = plinthLayout(p);
  const cl = HOOK.clr;
  const [z0, z1] = hookSlot(zc - HOOK.neck / 2, zc + HOOK.neck / 2, 1, p.ov);
  return {
    outline: rect(-Xb, zb, Xb, 0),
    holes: [rect(Xs - cl / 2, z0, Xs + t + cl / 2, z1), rect(-Xs - t - cl / 2, z0, -Xs + cl / 2, z1)],
    circles: [],
  };
}

/** Side strip: u = y, v = z. Hooks into the base on top, into the front and back at the ends. */
function sideStrip(p: PlinthDims) {
  const { t, yF, yB, zb, zc, hookY } = plinthLayout(p);
  const ov = p.ov;
  const pts: Pt[] = [[yF, zb], [yB, zb]];
  pts.push(...hookOutline([yB, zb], [0, 1], zc - zb, 1, ov, t));          // back end: out +y, head points up
  pts.push([yB, -t]);
  for (const yh of [...hookY].reverse()) {                                 // top edge, running towards the front
    pts.push(...hookOutline([yB, -t], [-1, 0], yB - yh, -1, ov, t));      // up through the base, head points back
  }
  pts.push([yF, -t]);
  pts.push(...hookOutline([yF, -t], [0, -1], -t - zc, -1, ov, t));        // front end: out -y, head points up
  return { outline: pts, holes: [], circles: [] };
}

export function plinthPanels(p: PlinthDims): Panel[] {
  const { t, Xs, yF, yB } = plinthLayout(p);
  const end = endStrip(p);
  const side = sideStrip(p);
  const x: Vec3 = [1, 0, 0];
  const y: Vec3 = [0, 1, 0];
  const z: Vec3 = [0, 0, 1];
  const minusY: Vec3 = [0, -1, 0];
  const frame = (origin: Vec3, a: Vec3, b: Vec3, c: Vec3) => ({ origin, a, b, c });
  return [
    { id: PLINTH_PANEL.front, name: 'plinth front', ...end, frame: frame([0, yF, 0], x, z, minusY), explodeDir: [0, -0.6, -0.8] },
    { id: PLINTH_PANEL.back, name: 'plinth back', ...structuredClone(end), frame: frame([0, yB + t, 0], x, z, minusY), explodeDir: [0, 0.6, -0.8] },
    { id: PLINTH_PANEL.side1, name: 'plinth side 1', ...side, frame: frame([Xs, 0, 0], y, z, x), explodeDir: [0.6, 0, -0.8] },
    { id: PLINTH_PANEL.side2, name: 'plinth side 2', ...structuredClone(side), frame: frame([-Xs - t, 0, 0], y, z, x), explodeDir: [-0.6, 0, -0.8] },
  ];
}

export function plinthHooks(p: PlinthDims, base: string): Hook[] {
  const { t, yF, yB, zc, hookY } = plinthLayout(p);
  const ov = p.ov;
  const out: Hook[] = [];
  for (const side of [PLINTH_PANEL.side1, PLINTH_PANEL.side2]) {
    for (const yh of hookY) out.push({ carrier: side, receiver: base, neckCentre: [yh, -t], outward: [0, 1], overhangDir: [1, 0], overhang: ov });
    out.push({ carrier: side, receiver: PLINTH_PANEL.front, neckCentre: [yF, zc], outward: [-1, 0], overhangDir: [0, 1], overhang: ov });
    out.push({ carrier: side, receiver: PLINTH_PANEL.back, neckCentre: [yB, zc], outward: [1, 0], overhangDir: [0, 1], overhang: ov });
  }
  return out;
}

/** The plinth's steps: after the base is laid out, before the walls go on. */
export function plinthSteps(p: PlinthDims): AssemblyStep[] {
  const depth = hookDepth(p.t);
  const ov = p.ov;
  const sides = [PLINTH_PANEL.side1, PLINTH_PANEL.side2];
  return [
    { label: 'Turn the base upside down. Push the hooks along the top of each plinth side into the slots near the side edges of the base.',
      panels: sides, kind: 'insert', direction: [0, 0, 1], distance: depth },
    { label: `Slide both plinth sides ${ov} mm towards the back of the base to lock them.`,
      panels: sides, kind: 'slide', direction: [0, 1, 0], distance: ov },
    { label: `Push the plinth front onto the hooks at the front ends of the plinth sides, with its top edge standing ${ov} mm past the floor of the base.`,
      panels: [PLINTH_PANEL.front], kind: 'insert', direction: [0, 1, 0], distance: depth },
    { label: `Slide the plinth front ${ov} mm so it locks and its top edge is level with the floor. It now covers the front edge of the base.`,
      panels: [PLINTH_PANEL.front], kind: 'slide', direction: [0, 0, -1], distance: ov },
    { label: `Push the plinth back onto the hooks at the back ends of the plinth sides, its top edge standing ${ov} mm past the floor.`,
      panels: [PLINTH_PANEL.back], kind: 'insert', direction: [0, -1, 0], distance: depth },
    { label: `Slide the plinth back ${ov} mm so it locks and its top edge is level with the floor. Turn the base the right way up.`,
      panels: [PLINTH_PANEL.back], kind: 'slide', direction: [0, 0, -1], distance: ov },
  ];
}

/** Areas and front-to-back centres of the strips, for the balance point. */
export function plinthMass(p: PlinthDims): [number, number][] {
  const { t, H, Xb, yF, yB, L } = plinthLayout(p);
  return [
    [2 * Xb * (H + t), yF - t / 2],
    [2 * Xb * (H + t), yB + t / 2],
    [2 * L * H, (yF + yB) / 2],
  ];
}
