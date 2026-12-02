import { describe, expect, it } from 'vitest';
import { APPROACH, stepScene } from '../../src/app/view3d/poses.ts';
import { instructionsFor, instructionsPdf } from '../../src/core/export/instructions.ts';
import { planExport } from '../../src/core/export/plan.ts';
import { HOOK, hookDepth } from '../../src/core/joints/hook.ts';
import { defaultSpec, generate, PANEL } from '../../src/core/templates/gabledBox.ts';

const spec = defaultSpec();
const model = generate(spec);
const t = spec.material.thickness;
const last = model.steps.length - 1;
const indexOf = (re: RegExp) => model.steps.findIndex((s) => re.test(s.label));

describe('steps view', () => {
  it('step 1 shows only the two sides, coming down from above their starting height', () => {
    const s = stepScene(model, t, 0, 0);
    expect([...s.poses.keys()].sort()).toEqual([PANEL.side1, PANEL.side2].sort());
    const z = s.poses.get(PANEL.side1)!.offset[2];
    expect(z).toBeCloseTo(HOOK.ovWall + hookDepth(t) + APPROACH, 9);
    expect(s.poses.get(PANEL.side1)!.tint).toBe('moving');
  });

  it('a step ends where the next begins', () => {
    for (let k = 0; k < last; k++) {
      const end = stepScene(model, t, k, 1);
      const next = stepScene(model, t, k + 1, 0);
      for (const [id, pose] of end.poses) {
        if (model.steps[k + 1].panels.includes(id)) continue;   // moving parts start back along their approach
        const o = next.poses.get(id)!.offset;
        pose.offset.forEach((x, i) => expect(o[i]).toBeCloseTo(x, 9));
      }
    }
  });

  it('the last step finishes with every part in place and none moving afterwards', () => {
    const s = stepScene(model, t, last, 1);
    expect(s.poses.size).toBe(model.panels.length);
    for (const [, p] of s.poses) p.offset.forEach((x) => expect(x).toBeCloseTo(0, 9));
  });

  it('a slide shows an arrow the way the part goes, and moves only its true distance', () => {
    const k = indexOf(/^Slide the base/);
    const start = stepScene(model, t, k, 0);
    const end = stepScene(model, t, k, 1);
    expect(start.arrows).toHaveLength(1);
    expect(start.arrows[0].dir).toEqual([-1, 0, 0]);
    const a = start.poses.get(PANEL.base)!.offset;
    const b = end.poses.get(PANEL.base)!.offset;
    expect(a[0] - b[0]).toBeCloseTo(HOOK.ovWall, 9);
  });
});

describe('instructions', () => {
  const plan = planExport(model, spec.sheet, t);
  const ins = instructionsFor(model, plan, 'Test house', HOOK.ovWall);

  it('lists every part with the sheet it is cut from, and every step in order', () => {
    expect(ins.parts.map((p) => p.name)).toEqual(model.panels.map((p) => p.name));
    for (const p of ins.parts) expect(p.sheet).toMatch(/^Sheet \d of \d$/);
    expect(ins.steps).toEqual(model.steps.map((s) => s.label));
  });

  it('downloads as A4', () => {
    const pdf = Buffer.from(instructionsPdf(ins)).toString('latin1');
    const box = pdf.match(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/)!;
    expect(Number(box[1]) * 25.4 / 72).toBeCloseTo(210, 1);
    expect(Number(box[2]) * 25.4 / 72).toBeCloseTo(297, 1);
    expect(pdf).toContain('(Steps) Tj');
  });
});
