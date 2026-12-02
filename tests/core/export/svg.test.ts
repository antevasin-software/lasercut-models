// Build step 1, done when: every point in the TypeScript SVG matches the Python
// prototype's SVG to within 0.01 mm, for the default design and the other settings.
// The loop is placed with the prototype's balance formula here; the app uses the cut parts (BUILD_BRIEF, Balance).
import { describe, expect, it } from 'vitest';
import { exportSvg } from '../../../src/core/export/svg.ts';
import { generate } from '../../../src/core/templates/gabledBox.ts';
import { fixture, SETTINGS, specFor } from '../../helpers.ts';

const TOLERANCE = 0.01;
const NUMBER = /-?\d+(?:\.\d+)?/g;

/** Splits an SVG into its text with numbers blanked out, and the numbers in order. */
function split(svg: string) {
  return { shape: svg.replace(NUMBER, '#'), numbers: (svg.match(NUMBER) ?? []).map(Number) };
}

describe('SVG matches the Python prototype', () => {
  for (const name of Object.keys(SETTINGS)) {
    it(name, () => {
      const spec = specFor(name);
      const ours = split(exportSvg(generate(spec, 'prototype'), spec.sheet));
      const theirs = split(fixture(name));
      // Same elements, attributes, labels and point counts, in the same order.
      expect(ours.shape.split('\n')).toEqual(theirs.shape.split('\n'));
      expect(ours.numbers.length).toBe(theirs.numbers.length);
      let worst = 0;
      let worstAt = -1;
      ours.numbers.forEach((x, i) => {
        const d = Math.abs(x - theirs.numbers[i]);
        if (d > worst) { worst = d; worstAt = i; }
      });
      expect(worst, `largest difference at number ${worstAt}`).toBeLessThanOrEqual(TOLERANCE);
    });
  }

  // Stricter than step 1 needs, but true today: the port reproduces the file exactly.
  // If an intentional change breaks this, regenerate nothing; fix the port or update the brief.
  it.each(Object.keys(SETTINGS))('%s is byte-identical', (name) => {
    const spec = specFor(name);
    expect(exportSvg(generate(spec, 'prototype'), spec.sheet)).toBe(fixture(name));
  });
});
