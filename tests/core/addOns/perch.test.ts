// The perch add-on: where it goes, its joint, its steps, and every check passing.
import { describe, expect, it } from 'vitest';
import { PERCH, PERCH_PANEL, perchLayout } from '../../../src/core/addOns/perch.ts';
import { checkSpec } from '../../../src/core/checks/index.ts';
import { checkSteps } from '../../../src/core/checks/steps.ts';
import { deriveGabledBox, generate, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { DesignSpec } from '../../../src/core/types.ts';
import { designReducer, initialSpec } from '../../../src/app/state.ts';
import type { SliderKey } from '../../../src/app/controls/sliders.ts';

const withSettings = (...sets: [SliderKey, number][]): DesignSpec =>
  sets.reduce((s, [key, value]) => designReducer(s, { type: 'set', key, value }), initialSpec());

describe('perch: every check passes', () => {
  const cases: [string, [SliderKey, number][]][] = [
    ['shortest', [['perch', PERCH.min]]],
    ['40 mm', [['perch', 40]]],
    ['longest', [['perch', PERCH.max]]],
    ['narrow house', [['perch', 40], ['width', 100]]],
    ['wide house', [['perch', 40], ['width', 250]]],
    ['3 mm sheet', [['perch', 40], ['thickness', 3]]],
    ['5 mm sheet', [['perch', 40], ['thickness', 5]]],
    ['small entrance', [['perch', 40], ['entrance', 25]]],
    ['shortest porch', [['perch', 40], ['porch', 0]]],
    ['with a plinth', [['perch', 40], ['plinth', 40]]],
  ];
  it.each(cases)('%s', (_name, sets) => {
    expect(checkSpec(withSettings(...sets))).toEqual([]);
  });

  it('a large, low entrance leaves no room under it, and the checks say so', () => {
    expect(checkSpec(withSettings(['perch', 40], ['entrance', 80], ['entranceHeight', 0.3])).length).toBeGreaterThan(0);
  });
});

describe('perch geometry and joint', () => {
  const spec = withSettings(['perch', 40]);
  const m = generate(spec);
  const d = deriveGabledBox(spec);
  const perch = m.panels.find((p) => p.id === PERCH_PANEL)!;
  const front = m.panels.find((p) => p.id === PANEL.front)!;

  it('adds one part, one hook, and one slot in the front wall', () => {
    expect(m.panels.at(-1)!.id).toBe(PERCH_PANEL);
    expect(m.hooks).toHaveLength(16 + 1);
    expect(front.holes).toHaveLength(generate(initialSpec()).panels[0].holes.length + 1);
  });

  it('sticks out 40 mm from the front wall, on the centre line, under the entrance', () => {
    const us = perch.outline.map(([u]) => u);
    expect(Math.min(...us)).toBeCloseTo(-40, 9);
    expect(perch.frame.origin[0]).toBeCloseTo(-d.t / 2, 9);
    const { z1 } = perchLayout(d);
    const holeBottom = d.HW * d.holeFrac - d.holeD / 2;
    expect(z1).toBeLessThan(holeBottom);
    // the slot's top keeps the set wood under the hole
    const slot = front.holes.at(-1)!;
    expect(holeBottom - Math.max(...slot.map(([, v]) => v))).toBeCloseTo(PERCH.wood, 9);
  });

  it('goes on last and locks by sliding down, so gravity holds it', () => {
    expect(m.steps.at(-1)).toMatchObject({ panels: [PERCH_PANEL], kind: 'slide', direction: [0, 0, -1] });
    expect(m.steps.at(-2)).toMatchObject({ panels: [PERCH_PANEL], kind: 'insert', direction: [0, 1, 0] });
    expect(checkSteps(m, d.t)).toEqual([]);
  });

  it('moves the balance point forward a little', () => {
    expect(d.massY).toBeLessThan(deriveGabledBox(initialSpec()).massY);
  });
});

describe('perch setting', () => {
  it('0 means none; anything above 0 is at least the minimum', () => {
    expect(withSettings(['perch', 0]).addOns).toEqual([]);
    expect(withSettings(['perch', 5]).addOns).toEqual([{ kind: 'perch', body: 'main', length: PERCH.min }]);
  });

  it('needs an entrance: removing the entrance removes the perch, and the setting is off without one', () => {
    expect(withSettings(['perch', 40], ['entrance', 0]).addOns).toEqual([]);
    expect(withSettings(['entrance', 0], ['perch', 40]).addOns).toEqual([]);
    const spec = withSettings(['entrance', 0]);
    spec.addOns = [{ kind: 'perch', body: 'main', length: 40 }];
    expect(() => generate(spec)).toThrow('Not supported yet: a perch without an entrance hole.');
  });

  it('does not change the house without it', () => {
    expect(generate(initialSpec())).toEqual(generate(withSettings(['perch', 40], ['perch', 0])));
  });
});
