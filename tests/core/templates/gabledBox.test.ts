import { describe, expect, it } from 'vitest';
import { defaultSpec, generate, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { DesignSpec, Vec3 } from '../../../src/core/types.ts';
import { cross3, dot3 } from '../../../src/core/vec.ts';

describe('generate', () => {
  const model = generate(defaultSpec());

  it('makes the eight parts in the prototype order', () => {
    expect(model.panels.map((p) => p.name)).toEqual(
      ['front', 'back', 'base', 'side 1', 'side 2', 'roof right', 'roof left', 'spine + loop']);
  });

  it('places every panel with a right-handed frame of unit vectors (c = a x b)', () => {
    for (const p of model.panels) {
      const { a, b, c } = p.frame;
      for (const v of [a, b, c, p.explodeDir]) expect(Math.hypot(...v)).toBeCloseTo(1, 12);
      const axb = cross3(a, b);
      axb.forEach((x, i) => expect(x).toBeCloseTo(c[i], 12));
    }
  });

  it('pulls every panel apart away from the centre of the house', () => {
    const centre: Vec3 = [0, 67.5, 100];
    for (const p of model.panels.filter((q) => q.id !== PANEL.ridgeBeam)) {
      const o = p.frame.origin;
      expect(dot3(p.explodeDir, [o[0] - centre[0], o[1] - centre[1], o[2] - centre[2]]), p.name).toBeGreaterThan(0);
    }
  });

  it('has 16 hooks, each between two real panels', () => {
    const ids = new Set(model.panels.map((p) => p.id));
    expect(model.hooks).toHaveLength(16);
    for (const h of model.hooks) {
      expect(ids.has(h.carrier) && ids.has(h.receiver)).toBe(true);
    }
  });

  it('hangs from the loop hole at the balance point', () => {
    expect(model.hangPoint[0]).toBe(0);
    expect(model.hangPoint[1]).toBe(62.6);
  });

  it('has assembly steps with unit directions, ending with both roof slides', () => {
    for (const s of model.steps) expect(Math.hypot(...s.direction)).toBeCloseTo(1, 12);
    expect(model.steps.slice(-1)[0]).toMatchObject({ kind: 'slide', panels: [PANEL.roofLeft], distance: 4 });
    for (const s of model.steps.filter((x) => x.kind === 'place')) expect(s.distance).toBe(0);
  });

  it('builds without an entrance hole', () => {
    const spec = defaultSpec();
    spec.features = spec.features.filter((f) => f.kind !== 'roundHole');
    expect(generate(spec).panels[0].circles).toEqual([]);
  });
});

describe('generate refuses what 0.1 cannot build', () => {
  const cases: [string, (s: DesignSpec) => void][] = [
    ['a flat roof', (s) => { s.bodies[0].roof = { kind: 'flat', overhang: 10 }; }],
    ['two bodies', (s) => { s.bodies.push({ ...s.bodies[0], id: 'second' }); }],
    ['floors', (s) => { s.bodies[0].floors = [0.5]; }],
    ['a lean-to', (s) => { s.bodies[0].attachTo = { body: 'x', face: 'left', offset: 0 }; }],
    ['add-ons', (s) => { s.addOns = [{ kind: 'tray', body: 'main', face: 'front', width: 60, depth: 40, heightRatio: 0.4 }]; }],
    ['a side entrance', (s) => { s.features[0] = { kind: 'roundHole', body: 'main', face: 'left', diameter: 30, heightRatio: 0.5 }; }],
    ['no hanging loop', (s) => { s.features = s.features.filter((f) => f.kind !== 'hangingLoop'); }],
  ];
  it.each(cases)('%s', (_name, change) => {
    const spec = defaultSpec();
    change(spec);
    expect(() => generate(spec)).toThrow(/^Not supported yet: /);
  });
});
