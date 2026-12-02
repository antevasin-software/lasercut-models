// Every check in reference/check.py, as Vitest tests. Each check must pass on the
// default design and on every comparison setting where the prototype's checks pass,
// and must catch a deliberately broken design.
import { describe, expect, it } from 'vitest';
import { checkHooks } from '../../../src/core/checks/hooks.ts';
import { checkOutlines } from '../../../src/core/checks/outlines.ts';
import { checkRidgeBeam } from '../../../src/core/checks/ridgeBeam.ts';
import { checkRoofFit } from '../../../src/core/checks/roofFit.ts';
import { checkSideTabs } from '../../../src/core/checks/sideTabs.ts';
import { checkSideWallLift } from '../../../src/core/checks/sideWallLift.ts';
import { checkBalance } from '../../../src/core/checks/balance.ts';
import { checkSpec, runChecks } from '../../../src/core/checks/index.ts';
import { deriveGabledBox, generate, PANEL } from '../../../src/core/templates/gabledBox.ts';
import type { Model } from '../../../src/core/types.ts';
import { specFor, VALID_SETTINGS } from '../../helpers.ts';

const build = (name: string) => {
  const spec = specFor(name);
  return { model: generate(spec), d: deriveGabledBox(spec) };
};
const clone = (m: Model): Model => structuredClone(m);

// Sample counts printed by the prototype's check for each setting. Matching them
// shows the roof check walks exactly the same points.
const ROOF_SAMPLES: Record<string, number> = {
  default: 602560, width120: 508480, width200: 779600, thick3: 607240, pitch30: 606200, pitch45: 600480,
};

describe.each(VALID_SETTINGS)('checks pass: %s', (name) => {
  const { model, d } = build(name);

  it('outlines closed, no self-crossings, at least 6 mm of wood round every cut', () => {
    expect(checkOutlines(model)).toEqual([]);
  });

  it('all 16 hooks: head passes through, neck seats at the slot end, overhang lands on wood', () => {
    expect(model.hooks).toHaveLength(16);
    expect(checkHooks(model, d.t)).toEqual([]);
  });

  it('side tabs drop into the base slots, and clear them when raised', () => {
    expect(checkSideTabs(model, d)).toEqual([]);
  });

  it('ridge-beam tenons pass through both gables; loop hole clear of the roof', () => {
    expect(checkRidgeBeam(model, d)).toEqual([]);
  });

  it('roof panels go on and slide without touching the loop or each other', () => {
    const r = checkRoofFit(model, d);
    expect(r.warnings).toEqual([]);
    expect(r.samples).toBe(ROOF_SAMPLES[name]);
  });

  it('side walls stop under the roof, too close to lift off their hooks', () => {
    expect(checkSideWallLift(model, d)).toEqual([]);
  });

  it('hangs level: the loop is over the centre of mass', () => {
    expect(checkBalance(model, d)).toEqual([]);
  });
});

describe('numbers the prototype reports for the default design', () => {
  const { d } = build('default');
  it('left roof laps 4.4 mm past the peak', () => expect((-d.ridgeL).toFixed(1)).toBe('4.4'));
  it('open slot beside the loop is about 4.3 x 31 mm', () => {
    expect((d.ovRoof + 0.3).toFixed(1)).toBe('4.3');
    expect((d.loopW + 0.6).toFixed(0)).toBe('31');
  });
  it('raised 6 mm, the side tabs clear the base by 2 mm', () => expect(d.ov - d.t).toBe(2));
  it('side walls stop 0.5 mm under the roof', () => {
    expect((d.HW + d.edge * Math.tan(d.th) - d.HS).toFixed(1)).toBe('0.5');
  });
  it('loop sits at the balance point, y = 62.6', () => expect(deriveGabledBox(specFor('default'), 'prototype').loopY).toBe(62.6));
  it('worked out from the cut parts instead, the loop sits 0.1 mm further back', () => expect(d.loopY).toBe(62.7));
});

describe('thickness 6 mm, where the prototype check fails', () => {
  it('is caught: the 6 mm overhang does not lift the side tabs out of the base', () => {
    const { model, d } = build('thick6');
    const w = checkSideTabs(model, d);
    expect(w).toHaveLength(1);
    expect(w[0].message).toContain('overhang must be more than the sheet thickness');
    expect(runChecks(model, d).length).toBeGreaterThan(0);
  });
});

describe('checks catch broken designs', () => {
  const { model, d } = build('default');

  it('clockwise outline', () => {
    const m = clone(model);
    m.panels[0].outline.reverse();
    expect(checkOutlines(m).map((w) => w.message)).toContain('The front outline runs clockwise or has no area.');
  });

  it('cut too close to the edge', () => {
    const m = clone(model);
    const front = m.panels.find((p) => p.id === PANEL.front)!;
    front.circles[0].r = 70;
    expect(checkOutlines(m).some((w) => w.panels[0] === PANEL.front)).toBe(true);
  });

  it('hook moved off its slot', () => {
    const m = clone(model);
    m.hooks[0].neckCentre = [m.hooks[0].neckCentre[0], m.hooks[0].neckCentre[1] + 3];
    const w = checkHooks(m, d.t);
    expect(w.length).toBeGreaterThan(0);
    expect(w[0].panels).toEqual([PANEL.side1, PANEL.front]);
  });

  it('hanging hole sunk into the roof', () => {
    const m = clone(model);
    m.panels.find((p) => p.id === PANEL.ridgeBeam)!.circles[0].c[1] -= 10;
    expect(checkRidgeBeam(m, d)).toHaveLength(1);
  });

  it('loop plate in the way of the roof', () => {
    expect(checkRoofFit(model, { ...d, loopY: d.loopY + 20 }).warnings.length).toBeGreaterThan(0);
  });

  it('side walls able to lift off their hooks', () => {
    expect(checkSideWallLift(model, { ...d, HS: d.HS - 10 })).toHaveLength(1);
  });

  it('hole too close to a slot (a check the prototype did not have)', () => {
    const m = clone(model);
    const hole = m.panels.find((p) => p.id === PANEL.front)!.circles[0];
    hole.c = [40, 127];     // level with the upper side-wall slot (z 119.65 to 134.05)
    hole.r = 20;            // edge at x = 60; that slot starts at x = 62.95
    const w = checkOutlines(m);
    expect(w).toHaveLength(1);
    expect(w[0].message).toBe('On the front, the 4.1 × 14.4 mm slot and the 40.0 mm hole are 3.0 mm apart. Minimum is 6 mm.');
  });

  it('hole over a slot', () => {
    const m = clone(model);
    const hole = m.panels.find((p) => p.id === PANEL.front)!.circles[0];
    hole.c = [64, 41.25];
    hole.r = 5;
    expect(checkOutlines(m).map((w) => w.message)).toContain('On the front, the 4.1 × 14.4 mm slot and the 10.0 mm hole overlap.');
  });

  it('hook messages give the numbers', () => {
    const m = clone(model);
    m.hooks[0].neckCentre = [m.hooks[0].neckCentre[0], m.hooks[0].neckCentre[1] + 3];
    for (const w of checkHooks(m, d.t)) expect(w.message).toMatch(/^Hook from side 1 into front: .*\d\.\d\d mm/);
  });

  it('house that cannot hang level', () => {
    const w = checkBalance(model, { ...d, massY: d.loopY + 10 });
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ severity: 'caution', panels: [PANEL.ridgeBeam] });
    expect(w[0].message).toContain('hang tilted backwards');
  });
});

describe('checkSpec', () => {
  it('passes the default design', () => expect(checkSpec(specFor('default'))).toEqual([]));

  it('reports a spec 0.1 cannot build as one error', () => {
    const spec = specFor('default');
    spec.bodies[0].roof = { kind: 'flat', overhang: 10 };
    expect(checkSpec(spec)).toEqual([{ severity: 'error', message: 'Not supported yet: a flat roof.', panels: [] }]);
  });

  it('lists errors before cautions', () => {
    const spec = specFor('thick6');
    spec.bodies[0].base.porch = 0;
    const w = checkSpec(spec);
    expect(w.length).toBeGreaterThan(1);
    const firstCaution = w.findIndex((x) => x.severity === 'caution');
    if (firstCaution >= 0) expect(w.slice(firstCaution).every((x) => x.severity === 'caution')).toBe(true);
  });

  it('flags a steep roof: at 50 degrees the left roof hits the right going on', () => {
    const spec = specFor('default');
    if (spec.bodies[0].roof.kind === 'gable') spec.bodies[0].roof.pitch = 50;
    expect(checkSpec(spec).map((w) => w.message)).toContain(
      'The roof left hits the roof right (slid 0 mm down the slope, 0 mm above its final place) while going on.');
  });
});
