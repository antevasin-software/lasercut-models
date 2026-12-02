// Every setting of the design: what each one edits in the spec, its range, how
// its value reads, and a plain description. The main sliders are always shown;
// the rest are under "More settings". Claude's "describe a change" works through
// this same list, so it can change nothing the user could not change by hand.
// Pure data and functions, so the reducer can be tested without React.
import { CANOPY } from '../../core/addOns/canopy.ts';
import { PERCH } from '../../core/addOns/perch.ts';
import { TRAY, trayCapacity } from '../../core/addOns/tray.ts';
import { deriveGabledBox } from '../../core/templates/gabledBox.ts';
import { PLINTH } from '../../core/addOns/plinth.ts';
import type { AddOn, Body, DesignSpec, Feature } from '../../core/types.ts';

export type SliderKey =
  | 'width' | 'depthRatio' | 'wallRatio' | 'pitch' | 'thickness'
  | 'entrance' | 'entranceHeight' | 'porch' | 'tray' | 'trayFill' | 'perch' | 'canopy' | 'plinth'
  | 'sideInset' | 'baseMargin' | 'eaveOverhang' | 'frontOverhang' | 'backOverhang' | 'loopWidth' | 'loopHole';

export interface SliderDef {
  key: SliderKey;
  label: string;
  unit: string;          // what the value is measured in, for Claude and for people
  about: string;         // what it changes on the house, in plain words
  min: number;
  max: number;
  step: number;
  advanced?: boolean;    // under "More settings"
  get(spec: DesignSpec): number;
  /** Returns a new spec; never changes the one passed in. */
  set(spec: DesignSpec, value: number): DesignSpec;
  /** Value as shown next to the slider. */
  show(spec: DesignSpec): string;
  /** Greyed out when the setting does not apply. */
  disabled?(spec: DesignSpec): boolean;
}

type RoundHole = Extract<Feature, { kind: 'roundHole' }>;
type Loop = Extract<Feature, { kind: 'hangingLoop' }>;
type Gable = Extract<Body['roof'], { kind: 'gable' }>;
type Plinth = Extract<AddOn, { kind: 'plinth' }>;
type Perch = Extract<AddOn, { kind: 'perch' }>;
type Tray = Extract<AddOn, { kind: 'tray' }>;
type Canopy = Extract<AddOn, { kind: 'canopy' }>;

const body = (spec: DesignSpec): Body => spec.bodies[0];
const hole = (spec: DesignSpec): RoundHole | undefined =>
  spec.features.find((f): f is RoundHole => f.kind === 'roundHole');
const loop = (spec: DesignSpec): Loop | undefined =>
  spec.features.find((f): f is Loop => f.kind === 'hangingLoop');
const plinthOf = (spec: DesignSpec): Plinth | undefined =>
  spec.addOns.find((a): a is Plinth => a.kind === 'plinth');
const perchOf = (spec: DesignSpec): Perch | undefined =>
  spec.addOns.find((a): a is Perch => a.kind === 'perch');
const trayOf = (spec: DesignSpec): Tray | undefined =>
  spec.addOns.find((a): a is Tray => a.kind === 'tray');
const canopyOf = (spec: DesignSpec): Canopy | undefined =>
  spec.addOns.find((a): a is Canopy => a.kind === 'canopy');
const gable = (spec: DesignSpec): Gable | undefined => {
  const r = body(spec).roof;
  return r.kind === 'gable' ? r : undefined;
};
const pitchOf = (spec: DesignSpec): number => {
  const r = body(spec).roof;
  return r.kind === 'gable' || r.kind === 'mono' ? r.pitch : 0;
};

/** Copies the spec and applies the change to the copy. */
function edit(spec: DesignSpec, change: (s: DesignSpec) => void): DesignSpec {
  const next = structuredClone(spec);
  change(next);
  return next;
}

const mm = (x: number) => `${Math.round(x)} mm`;

/** A gable roof overhang setting. */
const overhang = (key: SliderKey, label: string, field: 'eave' | 'front' | 'back', about: string, max: number): SliderDef => ({
  key, label, unit: 'mm', about, min: 0, max, step: 1, advanced: true,
  get: (s) => gable(s)?.[field] ?? 0,
  set: (s, v) => edit(s, (n) => { const g = gable(n); if (g) g[field] = v; }),
  show: (s) => mm(gable(s)?.[field] ?? 0),
});

export const SLIDERS: SliderDef[] = [
  {
    key: 'width', label: 'Width', unit: 'mm', min: 100, max: 250, step: 1,
    about: 'Outside width of the front and back walls. Every other proportion scales with it.',
    get: (s) => body(s).width,
    set: (s, v) => edit(s, (n) => { body(n).width = v; }),
    show: (s) => mm(body(s).width),
  },
  {
    key: 'depthRatio', label: 'Depth', unit: '× width', min: 0.6, max: 1.3, step: 0.01,
    about: 'Front-to-back depth of the house, as a multiple of the width.',
    get: (s) => body(s).depthRatio,
    set: (s, v) => edit(s, (n) => { body(n).depthRatio = v; }),
    show: (s) => `${mm(body(s).width * body(s).depthRatio)} (${body(s).depthRatio.toFixed(2)} × width)`,
  },
  {
    key: 'wallRatio', label: 'Wall height', unit: '× width', min: 0.7, max: 1.6, step: 0.01,
    about: 'Height of the walls from the base to where the roof starts, as a multiple of the width.',
    get: (s) => body(s).wallRatio,
    set: (s, v) => edit(s, (n) => { body(n).wallRatio = v; }),
    show: (s) => `${mm(body(s).width * body(s).wallRatio)} (${body(s).wallRatio.toFixed(2)} × width)`,
  },
  {
    key: 'pitch', label: 'Roof pitch', unit: 'degrees', min: 25, max: 55, step: 1,
    about: 'Angle of the two roof slopes from horizontal.',
    get: pitchOf,
    set: (s, v) => edit(s, (n) => {
      const r = body(n).roof;
      if (r.kind === 'gable' || r.kind === 'mono') r.pitch = v;
    }),
    show: (s) => `${pitchOf(s)}°`,
  },
  {
    key: 'thickness', label: 'Sheet thickness', unit: 'mm', min: 2.5, max: 6, step: 0.1,
    about: 'Thickness of the sheet the parts are cut from, as measured. Slots and hooks are sized from it.',
    get: (s) => s.material.thickness,
    set: (s, v) => edit(s, (n) => { n.material.thickness = v; }),
    show: (s) => `${s.material.thickness.toFixed(1)} mm`,
  },
  {
    key: 'entrance', label: 'Entrance hole', unit: 'mm', min: 0, max: 80, step: 1,
    about: 'Diameter of the round entrance hole in the front wall. 0 means no entrance hole.',
    get: (s) => hole(s)?.diameter ?? 0,
    set: (s, v) => edit(s, (n) => {
      const h = hole(n);
      if (v <= 0) {
        n.features = n.features.filter((f) => f.kind !== 'roundHole');
        n.addOns = n.addOns.filter((a) => a.kind !== 'perch' && a.kind !== 'canopy');   // both go with the entrance
      }
      else if (h) h.diameter = v;
      else n.features.unshift({ kind: 'roundHole', body: body(n).id, face: 'front', diameter: v, heightRatio: 0.65 });
    }),
    show: (s) => (hole(s) ? mm(hole(s)!.diameter) : 'none'),
  },
  {
    key: 'entranceHeight', label: 'Entrance height', unit: 'fraction of wall height', min: 0.3, max: 0.85, step: 0.01,
    about: 'Height of the centre of the entrance hole above the base, as a fraction of the wall height.',
    get: (s) => hole(s)?.heightRatio ?? 0.65,
    set: (s, v) => edit(s, (n) => { const h = hole(n); if (h) h.heightRatio = v; }),
    show: (s) => (hole(s) ? `${Math.round(hole(s)!.heightRatio * 100)}% of wall` : '–'),
    disabled: (s) => !hole(s),
  },
  {
    key: 'porch', label: 'Porch', unit: 'mm', min: 7, max: 120, step: 1,   // below 7 the front wall's hook slots run off the base
    about: 'How far the base sticks out in front of the front wall, as a landing.',
    get: (s) => body(s).base.porch,
    set: (s, v) => edit(s, (n) => { body(n).base.porch = v; }),
    show: (s) => mm(body(s).base.porch),
  },
  {
    key: 'tray', label: 'Tray', unit: 'mm', min: 0, max: TRAY.max, step: 1,
    about: `Height of a rim round the porch, making it a tray that holds food or nesting material. It lifts off for cleaning. 0 means no tray; otherwise at least ${TRAY.min} mm. Needs a porch of at least ${TRAY.minPorch} mm.`,
    get: (s) => trayOf(s)?.rim ?? 0,
    set: (s, v) => edit(s, (n) => {
      const fill = trayOf(n)?.fill ?? TRAY.fill;   // keep the seed allowance while the rim changes
      n.addOns = n.addOns.filter((a) => a.kind !== 'tray');
      if (v > 0) n.addOns.push({ kind: 'tray', body: body(n).id, rim: Math.max(TRAY.min, v), fill });
    }),
    show: (s) => { const tr = trayOf(s); return tr ? mm(tr.rim) : 'none'; },
    disabled: (s) => !trayOf(s) && body(s).base.porch < TRAY.minPorch,
  },
  {
    key: 'trayFill', label: 'Seed in tray', unit: '%', min: 0, max: 100, step: 10,
    about: `How full of seed to allow for, as a share of the tray filled to the rim. Seed on the porch pulls the front down as it fills and lets it back up as it is eaten, so the hanging loop goes where the house tilts the same small amount empty as full. 0 balances it empty. Needs a tray.`,
    get: (s) => Math.round((trayOf(s)?.fill ?? 0) * 100),
    set: (s, v) => edit(s, (n) => { const tr = trayOf(n); if (tr) tr.fill = v / 100; }),
    show: (s) => {
      const tr = trayOf(s);
      if (!tr) return '–';
      const pct = Math.round((tr.fill ?? 0) * 100);
      try {
        return `${pct}% (about ${Math.round(trayCapacity(deriveGabledBox(s, 'prototype')) * (tr.fill ?? 0))} g)`;
      } catch {
        return `${pct}%`;   // a design that cannot be built: the checks say why
      }
    },
    disabled: (s) => !trayOf(s),
  },
  {
    key: 'perch', label: 'Perch', unit: 'mm', min: 0, max: PERCH.max, step: 1,
    about: `How far a perch sticks out of the front wall, just under the entrance hole. It is a strip on edge that hooks into a slot and drops to lock. 0 means no perch; otherwise at least ${PERCH.min} mm. Needs an entrance hole.`,
    get: (s) => perchOf(s)?.length ?? 0,
    set: (s, v) => edit(s, (n) => {
      n.addOns = n.addOns.filter((a) => a.kind !== 'perch');
      if (v > 0) n.addOns.push({ kind: 'perch', body: body(n).id, length: Math.max(PERCH.min, v) });
    }),
    show: (s) => { const pe = perchOf(s); return pe ? mm(pe.length) : 'none'; },
    disabled: (s) => !hole(s),
  },
  {
    key: 'canopy', label: 'Canopy', unit: 'mm', min: 0, max: CANOPY.max, step: 1,
    about: `How far a small flat roof over the entrance sticks out from the front wall, to keep rain off it. It sits on two brackets that hook into the wall each side of the entrance. 0 means no canopy; otherwise at least ${CANOPY.min} mm. Needs an entrance hole.`,
    get: (s) => canopyOf(s)?.depth ?? 0,
    set: (s, v) => edit(s, (n) => {
      n.addOns = n.addOns.filter((a) => a.kind !== 'canopy');
      if (v > 0) n.addOns.push({ kind: 'canopy', body: body(n).id, depth: Math.max(CANOPY.min, v) });
    }),
    show: (s) => { const c = canopyOf(s); return c ? mm(c.depth) : 'none'; },
    disabled: (s) => !hole(s),
  },
  {
    key: 'plinth', label: 'Plinth', unit: 'mm', min: 0, max: PLINTH.max, step: 1,
    about: `Height of a plinth under the base: strips that make the base look like one deep block, flush with it at the front and back and set ${PLINTH.sideInset} mm in at the sides. 0 means no plinth; otherwise at least ${PLINTH.min} mm.`,
    get: (s) => plinthOf(s)?.height ?? 0,
    set: (s, v) => edit(s, (n) => {
      n.addOns = n.addOns.filter((a) => a.kind !== 'plinth');
      // Below the minimum there is no room for its hooks: snap up to it.
      if (v > 0) n.addOns.push({ kind: 'plinth', body: body(n).id, height: Math.max(PLINTH.min, v) });
    }),
    show: (s) => { const pl = plinthOf(s); return pl ? mm(pl.height) : 'none'; },
  },
  {
    key: 'baseMargin', label: 'Base edge', unit: 'mm', min: 7, max: 40, step: 1, advanced: true,   // below 7 the back wall's hook slots run off the base
    about: 'How far the base sticks out beyond the walls at the two sides and the back.',
    get: (s) => body(s).base.margin,
    set: (s, v) => edit(s, (n) => { body(n).base.margin = v; }),
    show: (s) => mm(body(s).base.margin),
  },
  overhang('eaveOverhang', 'Roof overhang at the sides', 'eave', 'How far the roof sticks out beyond the side walls, measured down the slope.', 50),
  overhang('frontOverhang', 'Roof overhang at the front', 'front', 'How far the roof sticks out in front of the front wall.', 60),
  overhang('backOverhang', 'Roof overhang at the back', 'back', 'How far the roof sticks out behind the back wall.', 40),
  {
    key: 'sideInset', label: 'Side wall inset', unit: 'mm', min: 6, max: 20, step: 1, advanced: true,
    about: 'How far the side walls sit in from the edges of the front and back walls, leaving a shoulder at each corner.',
    get: (s) => body(s).sideInset,
    set: (s, v) => edit(s, (n) => { body(n).sideInset = v; }),
    show: (s) => mm(body(s).sideInset),
  },
  {
    key: 'loopWidth', label: 'Hanging loop width', unit: 'mm', min: 20, max: 50, step: 1, advanced: true,
    about: 'Width of the hanging loop that rises through the roof ridge.',
    get: (s) => loop(s)?.width ?? 30,
    set: (s, v) => edit(s, (n) => { const l = loop(n); if (l) l.width = v; }),
    show: (s) => mm(loop(s)?.width ?? 30),
  },
  {
    key: 'loopHole', label: 'Hanging hole', unit: 'mm', min: 6, max: 25, step: 1, advanced: true,
    about: 'Diameter of the hole in the hanging loop, for the hook, cord or wire it hangs from.',
    get: (s) => loop(s)?.hole ?? 14,
    set: (s, v) => edit(s, (n) => { const l = loop(n); if (l) l.hole = v; }),
    show: (s) => mm(loop(s)?.hole ?? 14),
  },
];

export const sliderByKey = (key: SliderKey): SliderDef => {
  const def = SLIDERS.find((d) => d.key === key);
  if (!def) throw new Error(`no slider ${key}`);
  return def;
};
