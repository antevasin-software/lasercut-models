// The balance point worked out from the cut parts: the area sums, checked against
// counting, and the loop sitting over the result.
import { describe, expect, it } from 'vitest';
import { inside } from '../../src/core/checks/geom.ts';
import { centreOfMass, panelArea } from '../../src/core/massCentre.ts';
import { deriveGabledBox, generate, PANEL } from '../../src/core/templates/gabledBox.ts';
import type { DesignSpec, Panel, Pt } from '../../src/core/types.ts';
import { bbox, rect } from '../../src/core/vec.ts';
import { designReducer, initialSpec } from '../../src/app/state.ts';
import type { SliderKey } from '../../src/app/controls/sliders.ts';

const withSettings = (...sets: [SliderKey, number][]): DesignSpec =>
  sets.reduce((s, [key, value]) => designReducer(s, { type: 'set', key, value }), initialSpec());

const flat = (outline: Pt[], holes: Pt[][] = [], circles: Panel['circles'] = []): Panel => ({
  id: 'p', name: 'p', outline, holes, circles,
  frame: { origin: [0, 0, 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] }, explodeDir: [0, 0, 1],
});

/** Area and centroid by counting points on a fine grid: slow, but nothing to get wrong. The grid
 * is offset by an odd amount so its points do not land on the parts' edges, which sit on round numbers. */
function counted(p: Panel, step: number) {
  const b = bbox(p.outline);
  let n = 0, u = 0, v = 0;
  for (let x = b.x0 + step * 0.513; x < b.x1; x += step) {
    for (let y = b.y0 + step * 0.513; y < b.y1; y += step) {
      const q: Pt = [x, y];
      if (!inside(q, p.outline) || p.holes.some((h) => inside(q, h))) continue;
      if (p.circles.some(({ c, r }) => Math.hypot(x - c[0], y - c[1]) < r)) continue;
      n++; u += x; v += y;
    }
  }
  return { a: n * step * step, c: [u / n, v / n] };
}

describe('area and centroid of a part', () => {
  it('a plate with a slot and a round hole', () => {
    const { a, c } = panelArea(flat(rect(0, 0, 100, 50), [rect(80, 10, 90, 40)], [{ c: [25, 25], r: 10 }]));
    const parts = [[5000, 50, 25], [-300, 85, 25], [-Math.PI * 100, 25, 25]];
    const A = parts.reduce((s, [k]) => s + k, 0);
    expect(a).toBeCloseTo(A, 9);
    expect(c[0]).toBeCloseTo(parts.reduce((s, [k, x]) => s + k * x, 0) / A, 9);
    expect(c[1]).toBeCloseTo(25, 9);
  });

  it.each([PANEL.ridgeBeam, PANEL.front, PANEL.base, PANEL.side1])('agrees with counting for the %s', (id) => {
    const p = generate(withSettings(['tray', 30], ['canopy', 50], ['plinth', 40])).panels.find((q) => q.id === id)!;
    const exact = panelArea(p);
    const grid = counted(p, id === PANEL.ridgeBeam ? 0.15 : 0.4);   // finer for the small part with the curved loop
    expect(Math.abs(grid.a - exact.a) / exact.a).toBeLessThan(0.002);
    expect(Math.hypot(grid.c[0] - exact.c[0], grid.c[1] - exact.c[1])).toBeLessThan(0.1);
  });
});

describe('the loop sits over the centre of mass of the cut parts', () => {
  const cases: [string, [SliderKey, number][]][] = [
    ['default', []],
    ['narrow', [['width', 100]]],
    ['wide, 3 mm', [['width', 250], ['thickness', 3]]],
    ['steep, long porch', [['pitch', 50], ['porch', 80]]],
    ['every add-on, nothing in the tray', [['tray', 50], ['trayFill', 0], ['canopy', 80], ['perch', 80], ['plinth', 40]]],
  ];
  it.each(cases)('%s', (_name, sets) => {
    const spec = withSettings(...sets);
    const d = deriveGabledBox(spec);
    const m = generate(spec);
    const [x, y] = centreOfMass(m.panels, d.t).at;
    // Nearly symmetric side to side: only the left roof lapping over the right at the ridge moves it.
    expect(Math.abs(x)).toBeLessThan(0.05);
    expect(Math.abs(y - d.massY)).toBeLessThan(0.01);     // massY is for the loop where it ended up
    expect(Math.abs(m.hangPoint[1] - y)).toBeLessThanOrEqual(0.05 + 1e-9);   // rounded to 0.1 mm
  });

  it('counts the add-ons: a canopy brings the loop forward', () => {
    expect(deriveGabledBox(withSettings(['canopy', 80])).loopY).toBeLessThan(deriveGabledBox(initialSpec()).loopY);
  });
});
