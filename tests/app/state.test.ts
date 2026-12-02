import { describe, expect, it } from 'vitest';
import { designReducer, initialSpec } from '../../src/app/state.ts';
import { SLIDERS } from '../../src/app/controls/sliders.ts';
import { generate } from '../../src/core/templates/gabledBox.ts';

describe('design reducer', () => {
  it('sets a value without changing the old spec', () => {
    const before = initialSpec();
    const after = designReducer(before, { type: 'set', key: 'width', value: 180 });
    expect(after.bodies[0].width).toBe(180);
    expect(before.bodies[0].width).toBe(150);
  });

  it('keeps values inside the slider range', () => {
    const s = designReducer(initialSpec(), { type: 'set', key: 'pitch', value: 90 });
    expect(s.bodies[0].roof).toMatchObject({ pitch: 55 });
  });

  it('removes the entrance at 0 and adds it back', () => {
    const none = designReducer(initialSpec(), { type: 'set', key: 'entrance', value: 0 });
    expect(none.features.some((f) => f.kind === 'roundHole')).toBe(false);
    expect(designReducer(none, { type: 'set', key: 'entranceHeight', value: 0.5 })).toBe(none);
    const back = designReducer(none, { type: 'set', key: 'entrance', value: 40 });
    expect(back.features).toContainEqual(expect.objectContaining({ kind: 'roundHole', diameter: 40 }));
  });

  it('sets the bed size, and keeps it through a reset', () => {
    const s = designReducer(initialSpec(), { type: 'bed', width: 500, height: 300 });
    expect(s.sheet).toEqual({ width: 500, height: 300, gap: 5 });
    const changed = designReducer(s, { type: 'set', key: 'width', value: 200 });
    const reset = designReducer(changed, { type: 'reset' });
    expect(reset.bodies[0].width).toBe(150);
    expect(reset.sheet).toEqual({ width: 500, height: 300, gap: 5 });
  });

  it('a bed change leaves the design objects alone, so the model and checks need not rerun', () => {
    const before = initialSpec();
    const after = designReducer(before, { type: 'bed', width: 500 });
    expect(after.bodies).toBe(before.bodies);
    expect(after.features).toBe(before.features);
    expect(after.material).toBe(before.material);
  });

  it('resets to the default design', () => {
    const s = designReducer(designReducer(initialSpec(), { type: 'set', key: 'width', value: 200 }), { type: 'reset' });
    expect(s).toEqual(initialSpec());
  });

  // The 3D view regenerates on every slider move, so no slider position may make generate() throw.
  it.each(SLIDERS.map((d) => [d.key, d] as const))('%s: every position generates a model', (_key, def) => {
    for (const v of [def.min, (def.min + def.max) / 2, def.max]) {
      const spec = def.set(initialSpec(), v);
      expect(() => generate(spec)).not.toThrow();
    }
  });
});
