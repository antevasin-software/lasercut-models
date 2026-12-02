// Build step 6: the assembly steps are possible, and the view's replay agrees with them.
import { describe, expect, it } from 'vitest';
import { appearsAt, offsetAt } from '../../../src/core/assembly.ts';
import { checkSteps } from '../../../src/core/checks/steps.ts';
import { HOOK, hookDepth } from '../../../src/core/joints/hook.ts';
import { generate, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { Model } from '../../../src/core/types.ts';
import { specFor, VALID_SETTINGS } from '../../helpers.ts';

const build = (name = 'default') => {
  const spec = specFor(name);
  return { model: generate(spec), t: spec.material.thickness };
};
const clone = (m: Model): Model => structuredClone(m);
const stepIndex = (m: Model, label: RegExp) => m.steps.findIndex((s) => label.test(s.label));

describe.each(VALID_SETTINGS)('steps check passes: %s', (name) => {
  it('every hook goes straight in, then slides to lock', () => {
    const { model, t } = build(name);
    expect(checkSteps(model, t)).toEqual([]);
  });
});

describe('replaying the steps', () => {
  const { model, t } = build();
  const depth = hookDepth(t);

  it('ends with every part in its assembled place', () => {
    for (const p of model.panels) expect(offsetAt(model, p.id, model.steps.length)).toEqual([0, 0, 0]);
  });

  it('starts the sides raised by the push down and the lowering', () => {
    const [x, y, z] = offsetAt(model, PANEL.side1, 0);
    expect([x + 0, y + 0]).toEqual([0, 0]);
    expect(z).toBeCloseTo(HOOK.ovWall + depth, 12);
  });

  it('brings the sides in at the first step and the base just before the walls are lowered', () => {
    const appears = appearsAt(model);
    expect(appears.get(PANEL.side1)).toBe(0);
    expect(appears.get(PANEL.base)).toBe(stepIndex(model, /^Lower the walls/) - 1);
  });
});

describe('steps check catches impossible steps', () => {
  const { model, t } = build();
  const messages = (m: Model) => checkSteps(m, t).map((w) => w.message);

  it('a step left out', () => {
    const m = clone(model);
    m.steps.splice(stepIndex(m, /^Slide the base/), 1);
    expect(messages(m)).toContain('Assembly steps: the hook from front into base meets its slot 6.0 mm out of line with the open end, so its head would hit solid wood going in.');
  });

  it('a slide the wrong way', () => {
    const m = clone(model);
    const s = m.steps[stepIndex(m, /^Slide the base/)];
    s.direction = [1, 0, 0];
    expect(messages(m).some((x) => x.startsWith('Assembly steps: the hook from front into base'))).toBe(true);
  });

  it('a slide too short', () => {
    const m = clone(model);
    m.steps[stepIndex(m, /^Push both sides down/)].distance = 4;
    expect(messages(m)).toContain('Assembly steps: the hook from side 1 into front meets its slot 2.0 mm out of line with the open end, so its head would hit solid wood going in.');
    expect(messages(m)).toHaveLength(4);   // each side into front and back, said once per pair
  });

  it('an insert too short to clear the hook first', () => {
    const m = clone(model);
    m.steps[stepIndex(m, /^Put the right roof panel on/)].distance = 5;
    expect(messages(m)).toContain('Assembly steps: the hook from front into roof right is already 4.2 mm into its slot when the two parts first meet.');
  });

  it('pushing in and sliding in one move', () => {
    const m = clone(model);
    const k = stepIndex(m, /^Put the right roof panel on/);
    const insert = m.steps[k];
    const slide = m.steps[k + 1];
    // replace the two moves with the single straight move that adds them up
    const sum = insert.direction.map((d, i) => d * insert.distance + slide.direction[i] * slide.distance);
    const length = Math.hypot(...sum);
    m.steps.splice(k, 2, { ...insert, direction: sum.map((d) => d / length) as [number, number, number], distance: length });
    expect(messages(m).some((x) => /hook from front into roof right slides before its head is through/.test(x))).toBe(true);
  });

  it('a part no step puts in place', () => {
    const m = clone(model);
    m.steps = m.steps.filter((s) => !s.panels.includes(PANEL.ridgeBeam));
    expect(messages(m)).toContain('No assembly step puts the spine + loop in place.');
  });
});
