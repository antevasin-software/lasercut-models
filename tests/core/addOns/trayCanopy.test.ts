// The tray and canopy add-ons: where they go, their joints and steps, the room
// checks, and every check passing across the settings.
import { describe, expect, it } from 'vitest';
import { CANOPY, CANOPY_IDS, CANOPY_PANEL, canopyLayout } from '../../../src/core/addOns/canopy.ts';
import { PERCH_PANEL } from '../../../src/core/addOns/perch.ts';
import { TRAY, TRAY_IDS, TRAY_PANEL, trayCapacity, trayLayout } from '../../../src/core/addOns/tray.ts';
import { MAX_TILT } from '../../../src/core/checks/balance.ts';
import { centreOfMass } from '../../../src/core/massCentre.ts';
import { checkSpec } from '../../../src/core/checks/index.ts';
import { checkSteps } from '../../../src/core/checks/steps.ts';
import { deriveGabledBox, generate, hangTilt, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { DesignSpec, Model, Panel, Vec3 } from '../../../src/core/types.ts';
import { designReducer, initialSpec } from '../../../src/app/state.ts';
import { sliderByKey, type SliderKey } from '../../../src/app/controls/sliders.ts';

const withSettings = (...sets: [SliderKey, number][]): DesignSpec =>
  sets.reduce((s, [key, value]) => designReducer(s, { type: 'set', key, value }), initialSpec());

const panel = (m: Model, id: string): Panel => m.panels.find((p) => p.id === id)!;

function worldPoints(p: Panel, t: number): Vec3[] {
  const { origin: o, a, b, c } = p.frame;
  return p.outline.flatMap(([u, v]) => [0, 1].map((w) => [0, 1, 2].map((i) => o[i] + a[i] * u + b[i] * v + c[i] * t * w) as Vec3));
}
const range = (pts: Vec3[], i: number) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))];

describe('tray and canopy: every check passes', () => {
  const cases: [string, [SliderKey, number][]][] = [
    ['lowest tray', [['tray', TRAY.min]]],
    ['highest tray', [['tray', TRAY.max]]],
    ['tray, shortest porch', [['tray', 30], ['porch', TRAY.minPorch]]],
    ['tray, longest porch, half full', [['tray', 30], ['porch', 120], ['trayFill', 50]]],
    ['tray, narrow', [['tray', 30], ['width', 100]]],
    ['tray, wide', [['tray', 30], ['width', 250]]],
    ['tray, 3 mm', [['tray', 30], ['thickness', 3]]],
    ['tray, 5 mm', [['tray', 30], ['thickness', 5]]],
    ['tray with a plinth', [['tray', 30], ['plinth', 40]]],
    ['shortest canopy', [['canopy', CANOPY.min]]],
    ['longest canopy', [['canopy', CANOPY.max]]],
    ['canopy, wide', [['canopy', 50], ['width', 250]]],
    ['canopy, 3 mm', [['canopy', 50], ['thickness', 3]]],
    ['canopy, small entrance', [['canopy', 50], ['entrance', 30]]],
    ['everything', [['tray', 30], ['canopy', 50], ['perch', 30], ['plinth', 40]]],
  ];
  it.each(cases)('%s', (_name, sets) => {
    expect(checkSpec(withSettings(...sets))).toEqual([]);
  });
});

describe('tray', () => {
  const spec = withSettings(['tray', 30]);
  const m = generate(spec);
  const d = deriveGabledBox(spec);
  const t = d.t;

  it('adds three parts, four hooks and four slots in the porch', () => {
    expect(TRAY_IDS.every((id) => m.panels.some((p) => p.id === id))).toBe(true);
    expect(m.hooks).toHaveLength(16 + 4);
    expect(panel(m, PANEL.base).holes).toHaveLength(panel(generate(initialSpec()), PANEL.base).holes.length + 4);
  });

  it('stands on the porch, 30 mm high, in front of the front wall and inside the porch edges', () => {
    for (const id of TRAY_IDS) {
      const pts = worldPoints(panel(m, id), t).filter((q) => q[2] >= -1e-9);   // above the porch (tabs and hooks go through it)
      const [z0, z1] = range(pts, 2);
      expect([z0, z1].map((z) => Math.round(z * 1e9) / 1e9)).toEqual([0, 30]);
      const [y0, y1] = range(pts, 1);
      expect(y0).toBeGreaterThanOrEqual(-d.porch);
      expect(y1).toBeLessThan(0);
      const [x0, x1] = range(pts, 0);
      expect(x1).toBeLessThan(d.W / 2 + d.margin);
      expect(x0).toBeGreaterThan(-d.W / 2 - d.margin);
    }
  });

  it('goes on after the roof; the front slides down last, so gravity holds it', () => {
    const roofDone = m.steps.findIndex((s) => s.label.startsWith('Slide the left roof'));
    const first = m.steps.findIndex((s) => s.panels.some((id) => TRAY_IDS.includes(id)));
    expect(first).toBeGreaterThan(roofDone);
    const moves = m.steps.filter((s) => s.panels.includes(TRAY_PANEL.front));
    expect(moves.at(-1)).toMatchObject({ kind: 'slide', direction: [0, 0, -1] });
    expect(checkSteps(m, t)).toEqual([]);
  });

  it('needs a porch long enough: the setting is off without one, and a shorter porch says so', () => {
    expect(withSettings(['porch', 30], ['tray', 30]).addOns).toEqual([]);
    expect(checkSpec(withSettings(['tray', 30], ['porch', 30]))).toEqual([expect.objectContaining({
      message: 'A tray needs a porch of at least 40 mm; this one is 30 mm. Make the porch longer or take the tray off.',
    })]);
  });
});

describe('canopy', () => {
  const spec = withSettings(['canopy', 50]);
  const m = generate(spec);
  const d = deriveGabledBox(spec);
  const t = d.t;
  const L = canopyLayout(d);

  it('adds a plate and two brackets, two hooks and two slots in the front', () => {
    expect(CANOPY_IDS.every((id) => m.panels.some((p) => p.id === id))).toBe(true);
    expect(m.hooks).toHaveLength(16 + 2);
    expect(panel(m, PANEL.front).holes).toHaveLength(panel(generate(initialSpec()), PANEL.front).holes.length + 2);
  });

  it('the plate sits 10 mm over the entrance and sticks out 50 mm', () => {
    const pts = worldPoints(panel(m, CANOPY_PANEL.plate), t);
    const holeTop = d.HW * d.holeFrac + d.holeD / 2;
    expect(range(pts, 2)[0]).toBeCloseTo(holeTop + CANOPY.gap, 9);
    expect(range(pts, 1)[0]).toBeCloseTo(-50, 9);
    expect(range(pts, 0)[1]).toBeCloseTo(L.half, 9);
  });

  it('goes on after the roof: brackets slide down, then the plate is laid on', () => {
    const own = m.steps.filter((s) => s.panels.some((id) => CANOPY_IDS.includes(id)));
    expect(own.map((s) => s.kind)).toEqual(['insert', 'slide', 'insert']);
    expect(own[1].direction).toEqual([0, 0, -1]);
    expect(checkSteps(m, t)).toEqual([]);
  });

  it('pulls apart out from the front wall, further than the wall goes', () => {
    for (const id of CANOPY_IDS) expect(panel(m, id).explodeDir[1]).toBeLessThan(-1);
  });

  it('says plainly when there is no room beside the entrance or under the roof', () => {
    const narrow = checkSpec(withSettings(['canopy', 50], ['width', 100])).map((w) => w.message);
    expect(narrow.some((m) => m.startsWith('No room for the canopy brackets beside the entrance'))).toBe(true);
    const high = checkSpec(withSettings(['canopy', 50], ['entranceHeight', 0.85])).map((w) => w.message);
    expect(high.some((m) => m.startsWith('No room for the canopy under the roof'))).toBe(true);
  });

  it('needs an entrance: removing the entrance removes the canopy', () => {
    expect(withSettings(['canopy', 50], ['entrance', 0]).addOns).toEqual([]);
  });
});

describe('perch and tray together', () => {
  it('a long, low perch over the tray front is caught', () => {
    const w = checkSpec(withSettings(['tray', 30], ['entranceHeight', 0.4], ['perch', 80]));
    expect(w).toContainEqual(expect.objectContaining({ panels: [PERCH_PANEL, TRAY_PANEL.front] }));
  });
});

describe('seed in the tray', () => {
  const spec = withSettings(['tray', 30]);
  const d = deriveGabledBox(spec);
  const m = generate(spec);

  it('a new tray allows for it full of seed, and changing the rim keeps the allowance', () => {
    expect(sliderByKey('trayFill').get(spec)).toBe(100);
    expect(sliderByKey('trayFill').get(withSettings(['tray', 30], ['trayFill', 40], ['tray', 45]))).toBe(40);
    expect(sliderByKey('trayFill').disabled?.(initialSpec())).toBe(true);
  });

  it('holds its floor area times the rim height of seed', () => {
    const L = trayLayout(d);
    expect(trayCapacity(d)).toBeCloseTo(2 * L.Xs * (L.yB - L.yA) * 30 * TRAY.seedDensity, 9);
    expect(sliderByKey('trayFill').show(spec)).toBe(`100% (about ${Math.round(trayCapacity(d))} g)`);
  });

  it('brings the loop forward, to where the house tilts the same either way, empty or full', () => {
    const none = withSettings(['tray', 30], ['trayFill', 0]);
    const dn = deriveGabledBox(none);
    expect(Math.abs(dn.loopY - centreOfMass(generate(none).panels, dn.t).at[1])).toBeLessThanOrEqual(0.05 + 1e-9);
    expect(d.loopY).toBeLessThan(dn.loopY - 2);
    const [empty, full] = [hangTilt(d, m, 0), hangTilt(d, m, 1)];
    expect(empty).toBeLessThan(0);
    expect(full).toBeGreaterThan(0);
    expect(Math.abs(empty + full)).toBeLessThan(0.1);   // equal and opposite, to the loop's 0.1 mm rounding
  });

  it(`says when it would tilt more than ${MAX_TILT}°, and what to change`, () => {
    const w = checkSpec(withSettings(['tray', 30], ['porch', 120])).map((x) => x.message);
    expect(w).toEqual([expect.stringMatching(/^Hanging from its loop, the house tilts \d+\.\d° backwards with the tray empty and \d+\.\d° forwards with about \d+ g of seed in it\. Allow for less seed/)]);
    expect(checkSpec(withSettings(['tray', 30], ['porch', 120], ['trayFill', 50]))).toEqual([]);
  });
});
