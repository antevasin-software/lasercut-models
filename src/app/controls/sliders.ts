// The design sliders: what each one edits in the spec, its range and how its
// value reads. Pure data and functions, so the reducer can be tested without React.
import type { Body, DesignSpec, Feature } from '../../core/types.ts';

export type SliderKey =
  | 'width' | 'depthRatio' | 'wallRatio' | 'pitch' | 'thickness'
  | 'entrance' | 'entranceHeight' | 'porch';

export interface SliderDef {
  key: SliderKey;
  label: string;
  min: number;
  max: number;
  step: number;
  get(spec: DesignSpec): number;
  /** Returns a new spec; never changes the one passed in. */
  set(spec: DesignSpec, value: number): DesignSpec;
  /** Value as shown next to the slider. */
  show(spec: DesignSpec): string;
  /** Greyed out when the setting does not apply. */
  disabled?(spec: DesignSpec): boolean;
}

type RoundHole = Extract<Feature, { kind: 'roundHole' }>;

const body = (spec: DesignSpec): Body => spec.bodies[0];
const hole = (spec: DesignSpec): RoundHole | undefined =>
  spec.features.find((f): f is RoundHole => f.kind === 'roundHole');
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

export const SLIDERS: SliderDef[] = [
  {
    key: 'width', label: 'Width', min: 100, max: 250, step: 1,
    get: (s) => body(s).width,
    set: (s, v) => edit(s, (n) => { body(n).width = v; }),
    show: (s) => mm(body(s).width),
  },
  {
    key: 'depthRatio', label: 'Depth', min: 0.6, max: 1.3, step: 0.01,
    get: (s) => body(s).depthRatio,
    set: (s, v) => edit(s, (n) => { body(n).depthRatio = v; }),
    show: (s) => `${mm(body(s).width * body(s).depthRatio)} (${body(s).depthRatio.toFixed(2)} × width)`,
  },
  {
    key: 'wallRatio', label: 'Wall height', min: 0.7, max: 1.6, step: 0.01,
    get: (s) => body(s).wallRatio,
    set: (s, v) => edit(s, (n) => { body(n).wallRatio = v; }),
    show: (s) => `${mm(body(s).width * body(s).wallRatio)} (${body(s).wallRatio.toFixed(2)} × width)`,
  },
  {
    key: 'pitch', label: 'Roof pitch', min: 25, max: 55, step: 1,
    get: pitchOf,
    set: (s, v) => edit(s, (n) => {
      const r = body(n).roof;
      if (r.kind === 'gable' || r.kind === 'mono') r.pitch = v;
    }),
    show: (s) => `${pitchOf(s)}°`,
  },
  {
    key: 'thickness', label: 'Sheet thickness', min: 2.5, max: 6, step: 0.1,
    get: (s) => s.material.thickness,
    set: (s, v) => edit(s, (n) => { n.material.thickness = v; }),
    show: (s) => `${s.material.thickness.toFixed(1)} mm`,
  },
  {
    key: 'entrance', label: 'Entrance hole', min: 0, max: 80, step: 1,
    get: (s) => hole(s)?.diameter ?? 0,
    set: (s, v) => edit(s, (n) => {
      const h = hole(n);
      if (v <= 0) n.features = n.features.filter((f) => f.kind !== 'roundHole');
      else if (h) h.diameter = v;
      else n.features.unshift({ kind: 'roundHole', body: body(n).id, face: 'front', diameter: v, heightRatio: 0.65 });
    }),
    show: (s) => (hole(s) ? mm(hole(s)!.diameter) : 'none'),
  },
  {
    key: 'entranceHeight', label: 'Entrance height', min: 0.3, max: 0.85, step: 0.01,
    get: (s) => hole(s)?.heightRatio ?? 0.65,
    set: (s, v) => edit(s, (n) => { const h = hole(n); if (h) h.heightRatio = v; }),
    show: (s) => (hole(s) ? `${Math.round(hole(s)!.heightRatio * 100)}% of wall` : '–'),
    disabled: (s) => !hole(s),
  },
  {
    key: 'porch', label: 'Porch', min: 0, max: 120, step: 1,
    get: (s) => body(s).base.porch,
    set: (s, v) => edit(s, (n) => { body(n).base.porch = v; }),
    show: (s) => mm(body(s).base.porch),
  },
];

export const sliderByKey = (key: SliderKey): SliderDef => {
  const def = SLIDERS.find((d) => d.key === key);
  if (!def) throw new Error(`no slider ${key}`);
  return def;
};
