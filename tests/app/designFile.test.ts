// Saving, opening and sharing designs: round trips, and files or links that are wrong.
import { describe, expect, it } from 'vitest';
import { generate } from '../../src/core/templates/gabledBox.ts';
import type { DesignSpec } from '../../src/core/types.ts';
import { designFileName, designFileText, openDesign, openDesignText, openShareHash, settingsOf, shareHash } from '../../src/app/designFile.ts';
import { designReducer, initialSpec } from '../../src/app/state.ts';
import type { SliderKey } from '../../src/app/controls/sliders.ts';

const withSettings = (...sets: [SliderKey, number][]): DesignSpec =>
  sets.reduce((s, [key, value]) => designReducer(s, { type: 'set', key, value }), initialSpec());

const designed = withSettings(['width', 180], ['pitch', 35], ['entrance', 32], ['perch', 45], ['plinth', 30], ['eaveOverhang', 25], ['thickness', 3.2]);

/** A bed that is not the default, to show it is never taken from a design. */
const mine = (): DesignSpec => designReducer(initialSpec(), { type: 'bed', width: 700, height: 450 });

const ok = (o: ReturnType<typeof openDesign> | null) => {
  if (!o || 'error' in o) throw new Error(`expected a design, got ${JSON.stringify(o)}`);
  return o;
};

describe('design files', () => {
  it('round trip: the same settings and the same model, with no notes', () => {
    const opened = ok(openDesignText(designFileText(designed), initialSpec()));
    expect(opened.notes).toEqual([]);
    expect(settingsOf(opened.spec)).toEqual(settingsOf(designed));
    expect(generate(opened.spec)).toEqual(generate(designed));
  });

  it('lists every setting, readably', () => {
    const file = JSON.parse(designFileText(designed));
    expect(file).toMatchObject({ format: 'lasercut-design', version: 1, template: 'gabledBox' });
    expect(file.settings).toMatchObject({ width: 180, perch: 45, plinth: 30, entrance: 32 });
    expect(designFileName(designed)).toBe('house-180mm.design.json');
  });

  it('keeps the laser bed it is opened on', () => {
    expect(ok(openDesignText(designFileText(designed), mine())).spec.sheet).toEqual(mine().sheet);
  });

  it('refuses what is not a design, without guessing', () => {
    const cur = initialSpec();
    expect(openDesignText('not json', cur)).toEqual({ error: 'This is not a design file.' });
    expect(openDesignText('[1,2]', cur)).toEqual({ error: 'This is not a design file.' });
    expect(openDesign({ format: 'something-else' }, cur)).toEqual({ error: 'This is not a design file.' });
    expect(openDesign({ format: 'lasercut-design', version: 2, template: 'gabledBox', settings: {} }, cur))
      .toEqual({ error: 'This design was saved by a newer version of the app, so it cannot be opened here.' });
    expect(openDesign({ format: 'lasercut-design', version: 1, template: 'caravan', settings: {} }, cur))
      .toEqual({ error: 'This design uses a template this app does not have (caravan).' });
    expect(openDesign({ format: 'lasercut-design', version: 1, template: 'gabledBox' }, cur))
      .toEqual({ error: 'This design file has no settings.' });
  });

  it('keeps defaults for missing settings, brings values into range, and says what it changed', () => {
    const opened = ok(openDesign({
      format: 'lasercut-design', version: 1, template: 'gabledBox',
      settings: { width: 9000, plinth: 10, porch: 'long', colour: 3 },
    }, initialSpec()));
    expect(settingsOf(opened.spec)).toEqual({ ...settingsOf(initialSpec()), width: 250, plinth: 25 });
    expect(opened.notes).toEqual([
      'Not recognised, so left out: colour.',
      'Width: 9000 mm is outside what the app allows, so it is 250 mm.',
      'Porch: "long" is not a number, so it was left at 60 mm.',
      'Plinth: 10 mm is outside what the app allows, so it is 25 mm.',
    ]);
  });

  it('a perch with no entrance is left off quietly: the entrance is set first', () => {
    const opened = ok(openDesign({ format: 'lasercut-design', version: 1, template: 'gabledBox', settings: { entrance: 0, perch: 40 } }, initialSpec()));
    expect(opened.spec.addOns).toEqual([]);
    expect(opened.spec.features.some((f) => f.kind === 'roundHole')).toBe(false);
  });
});

describe('share links', () => {
  it('round trip through the address', () => {
    const hash = shareHash(designed);
    expect(hash).toMatch(/^design=[A-Za-z0-9_-]+$/);
    const opened = ok(openShareHash(`#${hash}`, mine()));
    expect(opened.notes).toEqual([]);
    expect(generate(opened.spec)).toEqual(generate(designed));
    expect(opened.spec.sheet).toEqual(mine().sheet);
  });

  it('holds only what differs from the default, so it stays short', () => {
    expect(shareHash(initialSpec()).length).toBeLessThan(120);
    const one = withSettings(['width', 200]);
    const decoded = JSON.parse(Buffer.from(shareHash(one).slice('design='.length), 'base64url').toString());
    expect(decoded.settings).toEqual({ width: 200 });
  });

  it('keeps a setting left at the default when turning a part on would change it', () => {
    const empty = withSettings(['tray', 30], ['trayFill', 0]);   // a new tray allows for it full of seed
    const opened = ok(openShareHash(`#${shareHash(empty)}`, mine()));
    expect(settingsOf(opened.spec).trayFill).toBe(0);
  });

  it('no design in the address is not an error; a damaged one is', () => {
    expect(openShareHash('', initialSpec())).toBeNull();
    expect(openShareHash('#other=1', initialSpec())).toBeNull();
    expect(openShareHash('#design=%%%', initialSpec())).toEqual({ error: 'This link is damaged: the design in it cannot be read.' });
    expect(openShareHash('#design=bm90IGpzb24', initialSpec())).toEqual({ error: 'This link is damaged: the design in it cannot be read.' });
  });
});
