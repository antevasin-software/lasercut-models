// The plinth add-on: geometry, joints, assembly order, and every check passing.
import { describe, expect, it } from 'vitest';
import { appearsAt } from '../../../src/core/assembly.ts';
import { PLINTH, PLINTH_IDS, PLINTH_PANEL } from '../../../src/core/addOns/plinth.ts';
import { checkSpec } from '../../../src/core/checks/index.ts';
import { checkSteps } from '../../../src/core/checks/steps.ts';
import { deriveGabledBox, generate, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { DesignSpec, Model, Panel, Vec3 } from '../../../src/core/types.ts';
import { designReducer, initialSpec } from '../../../src/app/state.ts';
import type { SliderKey } from '../../../src/app/controls/sliders.ts';

const withSettings = (...sets: [SliderKey, number][]): DesignSpec =>
  sets.reduce((s, [key, value]) => designReducer(s, { type: 'set', key, value }), initialSpec());

const panel = (m: Model, id: string): Panel => m.panels.find((p) => p.id === id)!;

/** Every outline point of a panel, in assembled space. */
function worldPoints(p: Panel, t: number): Vec3[] {
  const { origin: o, a, b, c } = p.frame;
  return p.outline.flatMap(([u, v]) => [0, 1].map((w) => [0, 1, 2].map((i) => o[i] + a[i] * u + b[i] * v + c[i] * t * w) as Vec3));
}
const range = (pts: Vec3[], i: number) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))];

describe('plinth: every check passes', () => {
  const cases: [string, [SliderKey, number][]][] = [
    ['shortest', [['plinth', PLINTH.min]]],
    ['40 mm', [['plinth', 40]]],
    ['tallest', [['plinth', PLINTH.max]]],
    ['narrow house', [['plinth', 40], ['width', 100]]],
    ['wide house', [['plinth', 40], ['width', 250]]],
    ['3 mm sheet', [['plinth', 40], ['thickness', 3]]],
    ['short porch', [['plinth', 40], ['porch', 20]]],
    ['long porch', [['plinth', 40], ['porch', 120]]],
    ['shallow', [['plinth', 40], ['depthRatio', 0.6]]],
  ];
  it.each(cases)('%s', (_name, sets) => {
    expect(checkSpec(withSettings(...sets))).toEqual([]);
  });
});

describe('plinth geometry', () => {
  const spec = withSettings(['plinth', 40]);
  const m = generate(spec);
  const d = deriveGabledBox(spec);
  const t = d.t;
  const base = worldPoints(panel(m, PANEL.base), t);
  const [bx0, bx1] = range(base, 0);
  const [by0, by1] = range(base, 1);

  it('adds four parts and eight hooks: two up into the base and one at each end, on each side', () => {
    expect(m.panels.map((p) => p.id).slice(-4)).toEqual(PLINTH_IDS);
    expect(m.hooks).toHaveLength(16 + 8);
  });

  it('front and back wrap the base edges, flush with its sides, top level with the floor, 40 mm below the base', () => {
    for (const [id, inner, outer] of [[PLINTH_PANEL.front, by0, by0 - t], [PLINTH_PANEL.back, by1, by1 + t]] as const) {
      const pts = worldPoints(panel(m, id), t);
      expect(range(pts, 0)).toEqual([bx0, bx1]);
      const [y0, y1] = range(pts, 1);
      expect([y0, y1].map((y) => Math.round(y * 1e9) / 1e9)).toEqual([Math.min(inner, outer), Math.max(inner, outer)]);
      const [z0, z1] = range(pts, 2);
      expect(z1).toBeCloseTo(0, 9);
      expect(z0).toBeCloseTo(-t - 40, 9);
    }
  });

  it('sides sit 6.5 mm in from the base side edges, between the front and back', () => {
    const side = worldPoints(panel(m, PLINTH_PANEL.side1), t);
    const [x0, x1] = range(side, 0);
    expect(x1).toBeCloseTo(bx1 - PLINTH.sideInset, 9);
    expect(x1 - x0).toBeCloseTo(t, 9);
  });

  it('goes on after the base is laid out and before the walls are lowered; slides with the base', () => {
    const appears = appearsAt(m);
    const layBase = m.steps.findIndex((s) => s.label.startsWith('Lay the base flat'));
    const lower = m.steps.findIndex((s) => s.label.startsWith('Lower the walls'));
    for (const id of PLINTH_IDS) {
      expect(appears.get(id)).toBeGreaterThan(layBase);
      expect(appears.get(id)).toBeLessThan(lower);
    }
    expect(m.steps.find((s) => s.label.startsWith('Slide the base'))!.panels).toEqual([PANEL.base, ...PLINTH_IDS]);
    expect(checkSteps(m, t)).toEqual([]);
  });

  it('the plinth front and back are the parts that slide down last: gravity keeps them locked', () => {
    for (const id of [PLINTH_PANEL.front, PLINTH_PANEL.back]) {
      const moves = m.steps.filter((s) => s.panels.includes(id) && !s.panels.includes(PANEL.base));
      expect(moves.at(-1)).toMatchObject({ kind: 'slide', direction: [0, 0, -1] });
    }
  });

  it('pulls apart away from the house, and downwards with the base', () => {
    for (const id of PLINTH_IDS) {
      const e = panel(m, id).explodeDir;
      expect(Math.hypot(...e)).toBeCloseTo(1, 12);
      expect(e[2]).toBeLessThan(0);
    }
  });
});

describe('plinth setting', () => {
  it('0 means none; anything above 0 is at least the minimum', () => {
    expect(withSettings(['plinth', 0]).addOns).toEqual([]);
    expect(withSettings(['plinth', 10]).addOns).toEqual([{ kind: 'plinth', body: 'main', height: PLINTH.min }]);
    expect(withSettings(['plinth', 50], ['plinth', 0]).addOns).toEqual([]);
  });

  it('does not change the house without it', () => {
    expect(generate(initialSpec())).toEqual(generate(withSettings(['plinth', 40], ['plinth', 0])));
  });

  it('still refuses add-ons that are not built', () => {
    const spec = initialSpec();
    spec.addOns = [{ kind: 'tray', body: 'main', face: 'front', width: 60, depth: 40, heightRatio: 0.4 }];
    expect(() => generate(spec)).toThrow('Not supported yet: a tray.');
    const two = withSettings(['plinth', 40]);
    two.addOns.push({ ...two.addOns[0] });
    expect(() => generate(two)).toThrow('Not supported yet: more than one plinth.');
  });
});
