// Gabled box: front, back, two sides, base, two roof panels and a ridge beam,
// held together with hook-and-slide joints. Ported line for line from
// reference/birdhouse.py, whose output is the ground truth (see docs/BUILD_BRIEF.md).
//
// Coordinates in assembled space: x across the width (0 on the centre line),
// y front to back (0 at the outer face of the front wall), z up (0 at the top
// face of the base).
import { plinthBaseSlots, plinthHooks, plinthPanels, plinthSteps, PLINTH_IDS } from '../addOns/plinth.ts';
import { canopyHooks, canopyPanels, canopySteps, canopyWallSlots } from '../addOns/canopy.ts';
import { trayBaseSlots, trayHooks, trayLoad, trayPanels, traySteps, TRAY } from '../addOns/tray.ts';
import { perchHook, perchPanel, perchSlot, perchSteps } from '../addOns/perch.ts';
import { HOOK, hookDepth, hookOutline, hookSlot } from '../joints/hook.ts';
import { centreOfMass, type Load } from '../massCentre.ts';
import { pyRound } from '../num.ts';
import type { AddOn, AssemblyStep, Body, DesignSpec, Feature, Hook, Model, Panel, Pt, Vec3 } from '../types.ts';
import { rect } from '../vec.ts';

/** Fixed sizes of the gabled box that are not in the spec. */
export const GABLED_BOX = {
  plainTab: 20.0,      // plain tab under each side wall
  roofTabV: 52.5,      // roof hook neck centre, distance from the peak along the slope
  bridge: 12.0,        // wood left above the ridge-beam slot in each gable
  tenonH: 15.0,        // ridge-beam tenon height
  roofGap: 0.5,        // side walls and ridge beam stop this far under the roof
  ridgeClear: 0.3,     // ridge clearance between the two roof panels
  notchClear: 0.3,     // clearance round the loop where it rises through the roof
  beamDrop: 4.0,       // ridge beam body extends this far below the tenon slots
  loopRise: 16.0,      // loop hole centre above the peak
  balanceMargin: 5.0,  // loop kept at least this far inside the front and back walls
} as const;

/** Every number the generator works out from the spec. The checks use these too. */
export interface GabledBoxDims {
  W: number;           // outer width of the front and back panels
  D: number;           // outer depth, front face to back face
  HW: number;          // wall height to the eaves
  pitch: number;       // roof pitch, degrees from horizontal
  t: number;           // material thickness
  edge: number;        // side wall inset from the front panel edges
  holeD: number;       // entrance hole diameter, 0 if there is none
  holeFrac: number;    // entrance hole centre as a fraction of wall height
  ov: number;          // hook overhang, walls and base
  ovRoof: number;      // hook overhang, roof
  margin: number;      // base margin at the sides and back
  porch: number;       // base extension in front
  ohEave: number;
  ohFront: number;
  ohBack: number;
  loopW: number;
  loopHole: number;
  th: number;          // pitch in radians
  rise: number;        // gable rise above the eaves
  HP: number;          // peak height
  LS: number;          // slope length, peak to eave corner
  HS: number;          // side wall height, just under the roof
  xs: number;          // inner face of the right side wall
  zs1: number;         // ridge-beam slot bottom
  zs2: number;         // ridge-beam slot top
  cornerZ: [number, number];   // heights of the side wall hooks
  sideY: [number, number];     // positions of the side wall tabs
  baseX: [number, number];     // positions of the hooks under the front and back
  ridgeR: number;      // right roof edge, down-slope of the peak
  ridgeL: number;      // left roof edge, past the peak (negative)
  loopReach: number;   // half the loop plate's width, measured along the slope
  loopY: number;       // loop position front to back: the balance point, kept inside the walls
  massY: number;       // front-to-back balance point (the centre of mass, or with seed in a tray where it tilts least), before loopY keeps it inside the walls
  plinthH: number;     // plinth height below the base, 0 for no plinth
  perchL: number;      // perch length out from the front wall, 0 for no perch
  trayH: number;       // tray rim height on the porch, 0 for no tray
  trayFill: number;    // how full of seed the loop allows for, 0 to 1; 0 balances the house empty
  canopyD: number;     // canopy depth out from the front wall, 0 for no canopy
}

export const PANEL = {
  front: 'front',
  back: 'back',
  base: 'base',
  side1: 'side1',
  side2: 'side2',
  roofRight: 'roofRight',
  roofLeft: 'roofLeft',
  ridgeBeam: 'ridgeBeam',
} as const;

/** The prototype's default design: 150 mm wide, 4 mm sheet, 40 degree roof. */
export function defaultSpec(): DesignSpec {
  return {
    version: 1,
    material: { thickness: 4.0, kerf: 0.1 },
    joints: 'hook',
    bodies: [{
      id: 'main',
      width: 150.0,
      depthRatio: 0.9,
      wallRatio: 1.1,
      sideInset: 8.0,
      base: { margin: 10.0, porch: 60.0 },
      roof: { kind: 'gable', pitch: 40.0, eave: 20.0, front: 20.0, back: 10.0 },
      floors: [],
    }],
    features: [
      { kind: 'roundHole', body: 'main', face: 'front', diameter: 64.0, heightRatio: 0.65 },
      { kind: 'hangingLoop', body: 'main', width: 30.0, hole: 14.0 },
    ],
    addOns: [],
    sheet: { width: 600.0, height: 400.0, gap: 5.0 },   // a placeholder bed until the real one is known
  };
}

class NotSupported extends Error {
  constructor(what: string) {
    super(`Not supported yet: ${what}.`);
    this.name = 'NotSupported';
  }
}

type GableRoof = Extract<Body['roof'], { kind: 'gable' }>;
type RoundHole = Extract<Feature, { kind: 'roundHole' }>;
type HangingLoop = Extract<Feature, { kind: 'hangingLoop' }>;
type AddOnOf<K extends AddOn['kind']> = Extract<AddOn, { kind: K }>;
type AddOns = { [K in AddOn['kind']]?: AddOnOf<K> };
const BUILT_ADD_ONS: readonly string[] = ['plinth', 'perch', 'tray', 'canopy'];

/** Checks the spec is something 0.1 can build, and picks out its parts. */
function unpack(spec: DesignSpec): { body: Body; roof: GableRoof; hole?: RoundHole; loop: HangingLoop; addOns: AddOns } {
  if (spec.version !== 1) throw new NotSupported(`design version ${String(spec.version)}`);
  if (spec.joints !== 'hook') throw new NotSupported(`${String(spec.joints)} joints`);
  if (spec.bodies.length !== 1) throw new NotSupported(`${spec.bodies.length} bodies (0.1 builds exactly one)`);
  const body = spec.bodies[0];
  if (body.attachTo) throw new NotSupported('a body attached to another body');
  if (body.floors.length > 0) throw new NotSupported('internal floors');
  if (body.roof.kind !== 'gable') throw new NotSupported(`a ${body.roof.kind} roof`);
  const addOns: Record<string, AddOn> = {};
  for (const a of spec.addOns) {
    if (!BUILT_ADD_ONS.includes(a.kind)) throw new NotSupported(`a ${a.kind}`);
    if (a.body !== body.id) throw new NotSupported(`a ${a.kind} on body "${a.body}"`);
    if (addOns[a.kind]) throw new NotSupported(`more than one ${a.kind}`);
    addOns[a.kind] = a;
  }
  const { perch, canopy, tray } = addOns as AddOns;
  let hole: RoundHole | undefined;
  let loop: HangingLoop | undefined;
  for (const f of spec.features) {
    if (f.body !== body.id) throw new NotSupported(`a feature on body "${f.body}"`);
    if (f.kind === 'roundHole') {
      if (hole) throw new NotSupported('more than one round hole');
      if (f.face !== 'front') throw new NotSupported(`a round hole on the ${f.face}`);
      hole = f;
    } else {
      if (loop) throw new NotSupported('more than one hanging loop');
      loop = f;
    }
  }
  if (!loop) throw new NotSupported('a gabled box without a hanging loop');
  if (perch && !hole) throw new NotSupported('a perch without an entrance hole');
  if (canopy && !hole) throw new NotSupported('a canopy without an entrance hole');
  if (tray && body.base.porch < TRAY.minPorch) {
    throw new Error(`A tray needs a porch of at least ${TRAY.minPorch} mm; this one is ${body.base.porch} mm. Make the porch longer or take the tray off.`);
  }
  return { body, roof: body.roof, hole, loop, addOns: addOns as AddOns };
}

/**
 * How the balance point is found. 'cut' (the app): from the parts as they will be
 * cut, every hook, slot and hole included. 'prototype': the prototype's area
 * formulas, which leave those out; kept so the step 1 comparison still holds.
 */
export type Balance = 'cut' | 'prototype';

/** Works out every dimension from the spec. Mirrors params() in the prototype, apart from the balance point. */
export function deriveGabledBox(spec: DesignSpec, balance: Balance = 'cut'): GabledBoxDims {
  const { body, roof, hole, loop, addOns } = unpack(spec);
  const { plinth, perch, tray, canopy } = addOns;
  const W = body.width;
  const t = spec.material.thickness;
  const edge = body.sideInset;
  const HW = pyRound(W * body.wallRatio, 1);
  const D = pyRound(W * body.depthRatio, 1);
  const th = roof.pitch * (Math.PI / 180);
  const rise = W / 2 * Math.tan(th);
  const HP = HW + rise;
  const zs2 = HP - GABLED_BOX.bridge;
  const d: Omit<GabledBoxDims, 'loopY' | 'massY'> = {
    W, D, HW, pitch: roof.pitch, t, edge,
    holeD: hole ? hole.diameter : 0,
    holeFrac: hole ? hole.heightRatio : 0,
    ov: HOOK.ovWall,
    ovRoof: HOOK.ovRoof,
    margin: body.base.margin,
    porch: body.base.porch,
    ohEave: roof.eave, ohFront: roof.front, ohBack: roof.back,
    loopW: loop.width, loopHole: loop.hole,
    th, rise, HP,
    LS: W / 2 / Math.cos(th),
    HS: HW + edge * Math.tan(th) - GABLED_BOX.roofGap,
    xs: W / 2 - edge - t,
    zs2,
    zs1: zs2 - GABLED_BOX.tenonH,
    cornerZ: [pyRound(HW * 0.25, 2), pyRound(HW * 0.75, 2)],
    sideY: [pyRound(D * 0.3, 2), pyRound(D * 0.7, 2)],
    baseX: [-W / 4, W / 4],
    // The right roof stops just short of the peak, the left roof runs past it and laps over.
    ridgeR: t * Math.cos(2 * th) / Math.sin(2 * th) + GABLED_BOX.ridgeClear,
    ridgeL: -(t / Math.sin(2 * th) + GABLED_BOX.ridgeClear),
    loopReach: (t / 2) / Math.cos(th),
    plinthH: plinth ? plinth.height : 0,
    perchL: perch ? perch.length : 0,
    trayH: tray ? tray.rim : 0,
    trayFill: tray ? tray.fill ?? 0 : 0,
    canopyD: canopy ? canopy.depth : 0,
  };
  const lo = t + loop.width / 2 + GABLED_BOX.balanceMargin;
  // The loop goes at the centre of mass, so the house hangs level, but no closer to the walls than lo.
  const place = (massY: number): GabledBoxDims => ({ ...d, massY, loopY: pyRound(Math.min(Math.max(massY, lo), D - lo), 1) });
  let p = place(prototypeCentreOfMass(d));
  if (balance === 'prototype') return p;
  // The loop is part of the weight, so moving it moves the balance point a little:
  // start from the prototype's estimate and repeat until the loop stops moving.
  for (let i = 0; i < 5; i++) {
    const next = place(balancePoint(p));
    if (next.loopY === p.loopY) return next;
    p = next;
  }
  return p;
}

/** Weights that are not parts: seed in the tray, `fill` from 0 (empty) to 1 (as full as allowed for). */
export function loadsAt(p: GabledBoxDims, fill: number): Load[] {
  return p.trayH > 0 && p.trayFill > 0 ? [trayLoad(p, p.trayFill * fill)] : [];
}

/**
 * Where the loop should go front to back. With nothing in a tray, over the centre
 * of mass. With seed in it the weight moves as it is eaten, so the loop goes where
 * the house tilts by the same angle empty as full, the least it can tilt either way.
 */
function balancePoint(p: GabledBoxDims): number {
  const ps = panels(p);
  const empty = centreOfMass(ps, p.t).at;
  if (loadsAt(p, 1).length === 0) return empty[1];
  const full = centreOfMass(ps, p.t, loadsAt(p, 1)).at;
  const Z = p.HP + GABLED_BOX.loopRise;                 // the hanging point
  // tilt = atan((loopY - y) / (Z - z)): equal and opposite for empty and full
  const [he, hf] = [Z - empty[2], Z - full[2]];
  return (empty[1] * hf + full[1] * he) / (he + hf);
}

/** How far the house tilts hanging from its loop, in degrees, `fill` as for loadsAt.
 * Positive is forwards (the front lower). */
export function hangTilt(p: GabledBoxDims, model: Model, fill: number): number {
  const [, y, z] = centreOfMass(model.panels, p.t, loadsAt(p, fill)).at;
  return Math.atan2(model.hangPoint[1] - y, model.hangPoint[2] - z) * 180 / Math.PI;
}

/** Front-to-back centre of mass. Mirrors balance_point() in the prototype, before its clamp:
 * the main parts only, as the prototype has no add-ons. The starting guess for the cut parts. */
function prototypeCentreOfMass(p: Omit<GabledBoxDims, 'loopY' | 'massY'>): number {
  const { W, D, HW, t } = p;
  const gable = W * HW + 0.5 * W * p.rise;
  const baseD = p.porch + D + p.margin;
  const roofL = p.ohFront + D + p.ohBack;
  const roofW = p.LS + p.ohEave;
  const parts: [number, number][] = [
    [gable - Math.PI * p.holeD ** 2 / 4, t / 2], [gable, D - t / 2],
    [2 * D * p.HS, D / 2],
    [(W + 2 * p.margin) * baseD, (D + p.margin - p.porch) / 2],
    [2 * roofL * roofW, (D + p.ohBack - p.ohFront) / 2],
  ];
  let num = 0;
  let den = 0;
  for (const [a, c] of parts) num += a * c;
  for (const [a] of parts) den += a;
  return num / den;
}

// ---------- panels ----------

interface Flat { outline: Pt[]; holes: Pt[][]; circles: { c: Pt; r: number }[] }

function gableOutline(p: GabledBoxDims): Pt[] {
  const { W, HW, HP, t, th } = p;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const pts: Pt[] = [[-W / 2, 0.0]];
  for (const cx of p.baseX) {                       // hooks down through the base, pointing +x
    pts.push(...hookOutline([-W / 2, 0.0], [1, 0], cx + W / 2, 1, p.ov, t));
  }
  pts.push([W / 2, 0.0], [W / 2, HW]);
  // roof hooks point up the slope, so each roof panel slides down the slope to lock
  pts.push(...hookOutline([W / 2, HW], [-c, s], p.LS - GABLED_BOX.roofTabV, 1, p.ovRoof, t), [0.0, HP]);
  pts.push(...hookOutline([0.0, HP], [-c, -s], GABLED_BOX.roofTabV, -1, p.ovRoof, t), [-W / 2, HW]);
  return pts;
}

function frontBack(p: GabledBoxDims, entrance: boolean): Flat {
  const { t } = p;
  const cl = HOOK.clr;
  const holes: Pt[][] = [rect(-t / 2 - cl / 2, p.zs1, t / 2 + cl / 2, p.zs2)];   // ridge-beam tenon slot
  for (const zc of p.cornerZ) {                     // slots for the side wall hooks (they point down)
    const [z0, z1] = hookSlot(zc - HOOK.neck / 2, zc + HOOK.neck / 2, -1, p.ov);
    holes.push(rect(p.xs - cl / 2, z0, p.xs + t + cl / 2, z1));
    holes.push(rect(-p.xs - t - cl / 2, z0, -p.xs + cl / 2, z1));
  }
  const circles = entrance && p.holeD > 0 ? [{ c: [0.0, p.HW * p.holeFrac] as Pt, r: p.holeD / 2 }] : [];
  if (entrance && p.perchL > 0) holes.push(perchSlot(p));     // perch hook, under the entrance
  if (entrance && p.canopyD > 0) holes.push(...canopyWallSlots(p));   // canopy brackets, each side of the entrance
  return { outline: gableOutline(p), holes, circles };
}

function side(p: GabledBoxDims): Flat {
  const { D, t, HS } = p;
  const hw = GABLED_BOX.plainTab / 2;
  const pts: Pt[] = [[t, 0.0]];
  for (const yc of p.sideY) {                       // plain tabs that drop into the base last
    pts.push([yc - hw, 0.0], [yc - hw, -t], [yc + hw, -t], [yc + hw, 0.0]);
  }
  pts.push([D - t, 0.0]);
  for (const zc of p.cornerZ) {                     // hooks through the back panel, pointing down
    pts.push(...hookOutline([D - t, 0.0], [0, 1], zc, -1, p.ov, t));
  }
  pts.push([D - t, HS], [t, HS]);
  for (const zc of [...p.cornerZ].reverse()) {      // hooks through the front panel, pointing down
    pts.push(...hookOutline([t, HS], [0, -1], HS - zc, 1, p.ov, t));
  }
  return { outline: pts, holes: [], circles: [] };
}

function base(p: GabledBoxDims): Flat {
  const { W, D, t } = p;
  const m = p.margin;
  const cl = HOOK.clr;
  const hw = GABLED_BOX.plainTab / 2 + cl / 2;
  const holes: Pt[][] = [];
  for (const cx of p.baseX) {
    const [x0, x1] = hookSlot(cx - HOOK.neck / 2, cx + HOOK.neck / 2, 1, p.ov);
    holes.push(rect(x0, -cl / 2, x1, t + cl / 2));               // front wall hooks
    holes.push(rect(x0, D - t - cl / 2, x1, D + cl / 2));        // back wall hooks
  }
  for (const c of p.sideY) {
    holes.push(rect(p.xs - cl / 2, c - hw, p.xs + t + cl / 2, c + hw));       // right wall tab
    holes.push(rect(-p.xs - t - cl / 2, c - hw, -p.xs + cl / 2, c + hw));     // left wall tab
  }
  if (p.plinthH > 0) holes.push(...plinthBaseSlots(p));
  if (p.trayH > 0) holes.push(...trayBaseSlots(p));                           // tray, on the porch                       // plinth side hooks
  return { outline: rect(-W / 2 - m, -p.porch, W / 2 + m, D + m), holes, circles: [] };
}

/** Roof panel. Local axes: u along the ridge from the front edge, v down the slope
 * from the panel's own ridge edge. */
function roofPanel(p: GabledBoxDims, left: boolean): Flat {
  const { D, t } = p;
  const cl = HOOK.clr;
  const of = p.ohFront;
  const edge = left ? p.ridgeL : p.ridgeR;          // where this panel's ridge edge sits
  const L = of + D + p.ohBack;
  const V = p.LS + p.ohEave - edge;
  // notch for the loop plate, long enough for the panel to go on up-slope and slide down
  const nd = p.loopReach + GABLED_BOX.notchClear + p.ovRoof - edge;
  const a = of + p.loopY - p.loopW / 2 - GABLED_BOX.notchClear;
  const b = of + p.loopY + p.loopW / 2 + GABLED_BOX.notchClear;
  const pts: Pt[] = [[0, 0], [a, 0], [a, nd], [b, nd], [b, 0], [L, 0], [L, V], [0, V]];
  const v = GABLED_BOX.roofTabV;
  const [v0, v1] = hookSlot(v - HOOK.neck / 2, v + HOOK.neck / 2, -1, p.ovRoof);
  const holes = [
    rect(of - cl / 2, v0 - edge, of + t + cl / 2, v1 - edge),
    rect(of + D - t - cl / 2, v0 - edge, of + D + cl / 2, v1 - edge),
  ];
  return { outline: pts, holes, circles: [] };
}

/** Ridge beam with its hanging loop. Local axes: u = y, v = z. */
function ridgeBeam(p: GabledBoxDims): Flat {
  const { D, t, HP } = p;
  const { zs1, zs2 } = p;
  const yl = p.loopY;
  const r = p.loopW / 2;
  const zb = zs1 - GABLED_BOX.beamDrop;                          // body bottom
  const zt = HP - t / 2 * Math.tan(p.th) - GABLED_BOX.roofGap;   // body top, just under the roof
  const zc = HP + GABLED_BOX.loopRise;                           // loop hole centre
  const pts: Pt[] = [[0, zs1], [t, zs1], [t, zb], [D - t, zb], [D - t, zs1], [D, zs1], [D, zs2],
    [D - t, zs2], [D - t, zt], [yl + r, zt]];
  for (let i = 0; i < 37; i++) {
    pts.push([yl + r * Math.cos(Math.PI * i / 36), zc + r * Math.sin(Math.PI * i / 36)]);
  }
  pts.push([yl - r, zt], [t, zt], [t, zs2], [0, zs2]);
  return { outline: pts, holes: [], circles: [{ c: [yl, zc], r: p.loopHole / 2 }] };
}

// ---------- assembly ----------

function panels(p: GabledBoxDims): Panel[] {
  const { t, D, HP } = p;
  const c = Math.cos(p.th);
  const s = Math.sin(p.th);
  const eR = p.ridgeR;
  const eL = p.ridgeL;
  const make = (id: string, name: string, flat: Flat, origin: Vec3, a: Vec3, b: Vec3, cc: Vec3, explodeDir: Vec3): Panel =>
    ({ id, name, ...flat, frame: { origin, a, b, c: cc }, explodeDir });
  // Order matters: the prototype's layout keeps it for parts of equal height.
  return [
    make(PANEL.front, 'front', frontBack(p, true), [0, t, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [0, -1, 0]),
    make(PANEL.back, 'back', frontBack(p, false), [0, D, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [0, 1, 0]),
    make(PANEL.base, 'base', base(p), [0, 0, -t], [1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]),
    make(PANEL.side1, 'side 1', side(p), [p.xs, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0], [1, 0, 0]),
    make(PANEL.side2, 'side 2', side(p), [-p.xs - t, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0]),
    make(PANEL.roofRight, 'roof right', roofPanel(p, false),
      [eR * c + t * s, -p.ohFront, HP - eR * s + t * c], [0, 1, 0], [c, 0, -s], [-s, 0, -c], [s, 0, c]),
    make(PANEL.roofLeft, 'roof left', roofPanel(p, true),
      [-eL * c, -p.ohFront, HP - eL * s], [0, 1, 0], [-c, 0, -s], [-s, 0, c], [-s, 0, c]),
    make(PANEL.ridgeBeam, 'spine + loop', ridgeBeam(p), [-t / 2, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, 1]),
    ...(p.plinthH > 0 ? plinthPanels(p) : []),
    ...(p.trayH > 0 ? trayPanels(p) : []),
    ...(p.canopyD > 0 ? canopyPanels(p) : []),
    ...(p.perchL > 0 ? [perchPanel(p)] : []),
  ];
}

function hooks(p: GabledBoxDims): Hook[] {
  const { t, D, HP } = p;
  const c = Math.cos(p.th);
  const s = Math.sin(p.th);
  const out: Hook[] = [];
  const add = (carrier: string, neckCentre: Pt, outward: Pt, overhangDir: Pt, overhang: number, receiver: string) =>
    out.push({ carrier, receiver, neckCentre, outward, overhangDir, overhang });
  for (const sd of [PANEL.side1, PANEL.side2]) {
    for (const zc of p.cornerZ) {
      add(sd, [t, zc], [-1, 0], [0, -1], p.ov, PANEL.front);
      add(sd, [D - t, zc], [1, 0], [0, -1], p.ov, PANEL.back);
    }
  }
  const v = GABLED_BOX.roofTabV;
  for (const g of [PANEL.front, PANEL.back]) {
    for (const cx of p.baseX) add(g, [cx, 0], [0, -1], [1, 0], p.ov, PANEL.base);
    add(g, [v * c, HP - v * s], [s, c], [-c, s], p.ovRoof, PANEL.roofRight);
    add(g, [-v * c, HP - v * s], [-s, c], [c, s], p.ovRoof, PANEL.roofLeft);
  }
  if (p.plinthH > 0) out.push(...plinthHooks(p, PANEL.base));
  if (p.trayH > 0) out.push(...trayHooks(p, PANEL.base));
  if (p.canopyD > 0) out.push(...canopyHooks(p, PANEL.front));
  if (p.perchL > 0) out.push(perchHook(p, PANEL.front));
  return out;
}

function steps(p: GabledBoxDims): AssemblyStep[] {
  const c = Math.cos(p.th);
  const s = Math.sin(p.th);
  const depth = hookDepth(p.t);
  const ov = p.ov;
  const ovr = p.ovRoof;
  const walls = [PANEL.front, PANEL.back, PANEL.side1, PANEL.side2, PANEL.ridgeBeam];
  const plinth = p.plinthH > 0;
  const baseAndPlinth = plinth ? [PANEL.base, ...PLINTH_IDS] : [PANEL.base];   // the plinth moves with the base
  return [
    { label: `Hold the two sides upright, as far apart as the house is wide, ${ov} mm higher than they will finish.`,
      panels: [PANEL.side1, PANEL.side2], kind: 'place', direction: [0, 0, -1], distance: 0 },
    { label: 'Push the front onto the sides\' front hooks.',
      panels: [PANEL.front], kind: 'insert', direction: [0, 1, 0], distance: depth },
    { label: 'Put the front tenon of the spine (the part with the loop) through the slot at the top of the front.',
      panels: [PANEL.ridgeBeam], kind: 'insert', direction: [0, -1, 0], distance: p.t },
    { label: 'Push the back onto the sides\' back hooks, over the spine\'s back tenon, trapping the spine.',
      panels: [PANEL.back], kind: 'insert', direction: [0, -1, 0], distance: depth },
    { label: 'Lay the base flat, porch to the front.',
      panels: [PANEL.base], kind: 'place', direction: [0, 0, -1], distance: 0 },
    ...(plinth ? plinthSteps(p) : []),
    { label: 'Lower the walls onto the base so the hooks under the front and back pass through it.',
      panels: walls, kind: 'insert', direction: [0, 0, -1], distance: depth },
    { label: `Slide the base ${ov} mm sideways, towards side 2. It now hangs on those hooks.`,
      panels: baseAndPlinth, kind: 'slide', direction: [-1, 0, 0], distance: ov },
    { label: `Push both sides down ${ov} mm. Their hooks lock, and the tabs underneath drop into the base so it cannot slide back.`,
      panels: [PANEL.side1, PANEL.side2], kind: 'slide', direction: [0, 0, -1], distance: ov },
    { label: 'Put the right roof panel on, over the hooks on the right slope.',
      panels: [PANEL.roofRight], kind: 'insert', direction: [-s, 0, -c], distance: depth },
    { label: `Slide the right roof panel ${ovr} mm down the slope to lock it.`,
      panels: [PANEL.roofRight], kind: 'slide', direction: [c, 0, -s], distance: ovr },
    { label: 'Put the left roof panel on, over the hooks on the left slope. It laps over the right panel at the ridge.',
      panels: [PANEL.roofLeft], kind: 'insert', direction: [s, 0, -c], distance: depth },
    { label: `Slide the left roof panel ${ovr} mm down the slope to lock it.`,
      panels: [PANEL.roofLeft], kind: 'slide', direction: [-c, 0, -s], distance: ovr },
    ...(p.canopyD > 0 ? canopySteps(p) : []),
    ...(p.trayH > 0 ? traySteps(p) : []),
    ...(p.perchL > 0 ? perchSteps(p) : []),
  ];
}

/** Spec in, model out. 0.1 builds one body with a gable roof; anything else throws. */
export function generate(spec: DesignSpec, balance: Balance = 'cut'): Model {
  const p = deriveGabledBox(spec, balance);
  return {
    panels: panels(p),
    hooks: hooks(p),
    steps: steps(p),
    hangPoint: [0, p.loopY, p.HP + GABLED_BOX.loopRise],
  };
}
