// Tray: a low rim on the porch, so food or nesting material put there stays
// there. Design in docs/tray-canopy-addons.md.
//
//   - A front strip across the porch, 6.5 mm in from its front edge, and two side
//     strips running back to the front wall. Their outer faces sit far enough in
//     from the porch's side edges to clear a plinth's side strips and slots
//     underneath, so tray and plinth can be used together.
//   - Joints, in order: the sides hook down through the porch and slide towards
//     the house. The front goes onto hooks at the sides' front ends and slides
//     down; as it does, two plain tabs underneath drop into slots in the porch.
//     Gravity holds the front down, its tabs hold it in place, and it holds the
//     sides' front ends, so the sides cannot slide back. The same pattern as the
//     plinth, the right way up.
//   - It goes on after the roof, and lifts off for cleaning.
//
// Coordinates as for the house: x across, y front to back (0 at the front wall's
// outer face), z up (0 at the top face of the base). The porch is y = -porch to 0.
import { HOOK, hookDepth, hookOutline, hookSlot } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { Load } from '../massCentre.ts';
import type { AssemblyStep, Hook, Panel, Pt, Vec3 } from '../types.ts';
import { rect } from '../vec.ts';
import { PLINTH } from './plinth.ts';

export const TRAY = {
  min: 28,            // mm rim height: room for the hooks at the sides' front ends
  max: 50,
  minPorch: 40,       // shortest porch that leaves room for the sides' hooks
  frontInset: 6.5,    // front strip, in from the porch's front edge (its tab slots need 6 mm of wood)
  endWood: 6.5,       // front strip runs this far past each side strip, round the hook slots
  wallGap: 0.5,       // side strips stop this short of the front wall
  tab: 20,            // width of the plain tabs under the front strip
  wood: 6.0,          // wood kept round the slots in the front strip
  fill: 1,            // how full of seed the loop allows for when a tray is added: full
  seedDensity: 0.0006, // g/mm³ of loose bird seed: mixed seed about 600 kg/m³ (sunflower 400, millet 700)
} as const;

export const TRAY_PANEL = {
  front: 'trayFront',
  side1: 'traySide1',   // +x
  side2: 'traySide2',   // -x
} as const;

export const TRAY_IDS: string[] = Object.values(TRAY_PANEL);

/** The house dimensions the tray depends on. */
export type TrayDims = Pick<GabledBoxDims, 't' | 'W' | 'margin' | 'porch' | 'ov' | 'trayH'>;

/** Where everything goes. */
export function trayLayout(p: TrayDims) {
  const { t } = p;
  const H = p.trayH;
  const h2 = HOOK.neck / 2;
  const Xb = p.W / 2 + p.margin;                          // porch side edge
  const Xo = Xb - (PLINTH.sideInset + t + 6.5);           // outer face of the +x side: clear of a plinth side and its slot
  const Xs = Xo - t;                                      // inner face of the +x side
  const Xf = Xo + TRAY.endWood;                           // front strip half-length
  const yF = -p.porch + TRAY.frontInset;                  // front strip, front face
  const yA = yF + t;                                      // front strip, back face: the sides' front ends
  const yB = -TRAY.wallGap;                               // sides' back ends
  const yh = yA + h2 + p.ov + HOOK.slotExtra + 2;         // neck centre of each side's hook into the porch
  // Hook at each side's front end: neck centre zc, its slot (running down from the
  // neck by the overhang) keeping `wood` clear of the bottom, its head of the top.
  const lo = h2 + p.ov + HOOK.slotExtra + HOOK.clr + TRAY.wood;
  const hi = H - (h2 + HOOK.clr + TRAY.wood);
  const zc = (lo + hi) / 2;
  const tabX = Xs / 2;                                    // the front strip's tabs, halfway out
  return { t, H, Xb, Xo, Xs, Xf, yF, yA, yB, yh, zc, tabX };
}

/** Slots in the base (the porch) for the tray, in base coordinates (u = x, v = y). */
export function trayBaseSlots(p: TrayDims): Pt[][] {
  const { t, Xs, yF, yh, tabX } = trayLayout(p);
  const cl = HOOK.clr;
  const [y0, y1] = hookSlot(yh - HOOK.neck / 2, yh + HOOK.neck / 2, 1, p.ov);
  const hw = TRAY.tab / 2 + cl / 2;
  return [
    rect(Xs - cl / 2, y0, Xs + t + cl / 2, y1),            // side hooks
    rect(-Xs - t - cl / 2, y0, -Xs + cl / 2, y1),
    rect(tabX - hw, yF - cl / 2, tabX + hw, yF + t + cl / 2),      // front strip tabs
    rect(-tabX - hw, yF - cl / 2, -tabX + hw, yF + t + cl / 2),
  ];
}

/** Front strip: u = x, v = z. Tabs underneath, slots for the sides' front hooks. */
function frontStrip(p: TrayDims) {
  const { t, H, Xs, Xf, zc, tabX } = trayLayout(p);
  const cl = HOOK.clr;
  const hw = TRAY.tab / 2;
  const outline: Pt[] = [[-Xf, 0]];
  for (const x of [-tabX, tabX]) outline.push([x - hw, 0], [x - hw, -t], [x + hw, -t], [x + hw, 0]);
  outline.push([Xf, 0], [Xf, H], [-Xf, H]);
  const [z0, z1] = hookSlot(zc - HOOK.neck / 2, zc + HOOK.neck / 2, 1, p.ov);
  return {
    outline,
    holes: [rect(Xs - cl / 2, z0, Xs + t + cl / 2, z1), rect(-Xs - t - cl / 2, z0, -Xs + cl / 2, z1)],
    circles: [],
  };
}

/** Side strip: u = y, v = z. A hook down through the porch, a hook at the front end. */
function sideStrip(p: TrayDims) {
  const { t, H, yA, yB, yh, zc } = trayLayout(p);
  const pts: Pt[] = [[yA, 0]];
  pts.push(...hookOutline([yA, 0], [1, 0], yh - yA, 1, p.ov, t));      // down through the porch, head towards the house
  pts.push([yB, 0], [yB, H], [yA, H]);
  pts.push(...hookOutline([yA, H], [0, -1], H - zc, -1, p.ov, t));     // front end: out -y, head points up
  return { outline: pts, holes: [], circles: [] };
}

export function trayPanels(p: TrayDims): Panel[] {
  const { t, Xs, yA } = trayLayout(p);
  const front = frontStrip(p);
  const side = sideStrip(p);
  const x: Vec3 = [1, 0, 0];
  const y: Vec3 = [0, 1, 0];
  const z: Vec3 = [0, 0, 1];
  const frame = (origin: Vec3, a: Vec3, b: Vec3, c: Vec3) => ({ origin, a, b, c });
  return [
    { id: TRAY_PANEL.front, name: 'tray front', ...front, frame: frame([0, yA, 0], x, z, [0, -1, 0]), explodeDir: [0, -2.4, -1] },
    { id: TRAY_PANEL.side1, name: 'tray side 1', ...side, frame: frame([Xs, 0, 0], y, z, x), explodeDir: [0.4, -1.6, -1] },
    { id: TRAY_PANEL.side2, name: 'tray side 2', ...structuredClone(side), frame: frame([-Xs - t, 0, 0], y, z, x), explodeDir: [-0.4, -1.6, -1] },
  ];
}

export function trayHooks(p: TrayDims, base: string): Hook[] {
  const { yA, yh, zc } = trayLayout(p);
  const out: Hook[] = [];
  for (const side of [TRAY_PANEL.side1, TRAY_PANEL.side2]) {
    out.push({ carrier: side, receiver: base, neckCentre: [yh, 0], outward: [0, -1], overhangDir: [1, 0], overhang: p.ov });
    out.push({ carrier: side, receiver: TRAY_PANEL.front, neckCentre: [yA, zc], outward: [-1, 0], overhangDir: [0, 1], overhang: p.ov });
  }
  return out;
}

/** The tray's steps: after the roof. */
export function traySteps(p: TrayDims): AssemblyStep[] {
  const depth = hookDepth(p.t);
  const ov = p.ov;
  const sides = [TRAY_PANEL.side1, TRAY_PANEL.side2];
  return [
    { label: 'Push the hooks under the two tray sides down through the slots near the side edges of the porch.',
      panels: sides, kind: 'insert', direction: [0, 0, -1], distance: depth },
    { label: `Slide both tray sides ${ov} mm towards the house to lock them.`,
      panels: sides, kind: 'slide', direction: [0, 1, 0], distance: ov },
    { label: `Push the tray front onto the hooks at the front ends of the tray sides, holding it ${ov} mm higher than it will finish.`,
      panels: [TRAY_PANEL.front], kind: 'insert', direction: [0, 1, 0], distance: depth },
    { label: `Slide the tray front ${ov} mm down to lock it. The tabs underneath drop into the porch.`,
      panels: [TRAY_PANEL.front], kind: 'slide', direction: [0, 0, -1], distance: ov },
  ];
}

/** Grams of seed the tray holds filled to the rim. */
export function trayCapacity(p: TrayDims): number {
  const { H, Xs, yA, yB } = trayLayout(p);
  return 2 * Xs * (yB - yA) * H * TRAY.seedDensity;
}

/** Seed in the tray, `fill` from 0 (none) to 1 (to the rim), as one weight at its centre. */
export function trayLoad(p: TrayDims, fill: number): Load {
  const { H, yA, yB } = trayLayout(p);
  return { grams: trayCapacity(p) * fill, at: [0, (yA + yB) / 2, H * fill / 2] };
}
