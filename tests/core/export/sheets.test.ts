// Build step 4: parts packed onto sheets of the bed size, a test piece in every
// export, PDF pages the size of the bed at 1:1, SVG offering the same sheets.
import { describe, expect, it } from 'vitest';
import { checkOutlines } from '../../../src/core/checks/outlines.ts';
import { exportPdf } from '../../../src/core/export/pdf.ts';
import { planExport } from '../../../src/core/export/plan.ts';
import { exportSheetSvg } from '../../../src/core/export/svg.ts';
import { HOOK } from '../../../src/core/joints/hook.ts';
import { testPieces } from '../../../src/core/joints/testPiece.ts';
import { packSheets, toSheet, type CutPart, type Sheet } from '../../../src/core/layout/pack.ts';
import { defaultSpec, generate } from '../../../src/core/templates/gabledBox.ts';
import type { Model, Pt } from '../../../src/core/types.ts';
import { area, bbox, rect } from '../../../src/core/vec.ts';

const model = generate(defaultSpec());
const BED = { width: 600, height: 400, gap: 5 };
const PT = 72 / 25.4;

/** Every point a sheet draws, in sheet millimetres. */
const sheetPoints = (s: Sheet): Pt[] =>
  s.placed.flatMap((p) => [p.part.outline, ...p.part.holes].flat().map((pt) => toSheet(p, pt)));

describe('packing onto sheets', () => {
  it('places every part of the default design on a 600 x 400 bed, inside the margins', () => {
    const { sheets, tooBig } = packSheets(model.panels, BED);
    expect(tooBig).toEqual([]);
    expect(sheets.flatMap((s) => s.placed.map((p) => p.part.name)).sort()).toEqual(model.panels.map((p) => p.name).sort());
    for (const s of sheets) {
      for (const [x, y] of sheetPoints(s)) {
        expect(x).toBeGreaterThanOrEqual(BED.gap - 1e-9);
        expect(x).toBeLessThanOrEqual(BED.width - BED.gap + 1e-9);
        expect(y).toBeGreaterThanOrEqual(BED.gap - 1e-9);
        expect(y).toBeLessThanOrEqual(BED.height - BED.gap + 1e-9);
      }
    }
  });

  it('keeps parts apart by at least the gap', () => {
    for (const s of packSheets(model.panels, BED).sheets) {
      const boxes = s.placed.map((p) => bbox(p.part.outline.map((pt) => toSheet(p, pt))));
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
        const apart = Math.max(b.x0 - a.x1, a.x0 - b.x1, b.y0 - a.y1, a.y0 - b.y1);
        expect(apart).toBeGreaterThanOrEqual(BED.gap - 1e-9);
      }));
    }
  });

  it('draws parts at full size, and turning a part does not mirror it', () => {
    const front = model.panels[0];
    const { sheets } = packSheets([front], { width: 300, height: 200, gap: 5 });   // fits only turned
    const p = sheets[0].placed[0];
    expect(p.rotated).toBe(true);
    const flat = packSheets([front], BED).sheets[0].placed[0];
    expect(flat.rotated).toBe(false);
    for (const q of [p, flat]) {
      const drawn = front.outline.map((pt) => toSheet(q, pt));
      // Sheet y runs down, so a counter-clockwise part draws clockwise: same area, sign flipped, either way.
      expect(area(drawn)).toBeCloseTo(-area(front.outline), 9);
    }
  });

  it('names a part too big for the bed, either way round', () => {
    const plan = planExport(model, { width: 200, height: 200, gap: 5 }, 4);
    expect(plan.problems).toContain('The base (170 × 205 mm) does not fit on the 200 × 200 mm bed, even turned, with 5 mm round the edge.');
    expect(plan.problems).toHaveLength(3);   // front, back and base
  });

  it('asks for a bed size when there is none', () => {
    expect(planExport(model, { width: 0, height: 400, gap: 5 }, 4).problems).toEqual(['Enter the laser bed width and height.']);
  });
});

describe('test piece', () => {
  const t = 4;
  const [hook, slotPlate] = testPieces(t);

  it('comes first, on its own sheet, in every export', () => {
    const plan = planExport(model, BED, t);
    expect(plan.problems).toEqual([]);
    expect(plan.sheets[0].title).toBe('Test piece: cut this first');
    expect(plan.sheets[0].placed.map((p) => p.part.name)).toEqual(['test hook', 'test slot']);
    expect(plan.sheets.slice(1).map((s) => s.title)).toEqual(plan.sheets.slice(1).map((_, i, all) => `Sheet ${i + 1} of ${all.length}`));
  });

  it('has a slot that fits its hook the way the house slots do', () => {
    const head = bbox(hook.outline.filter(([, v]) => v > 24));     // the hook above the plate
    const slot = bbox(slotPlate.holes[0]);
    expect(head.x1 - head.x0).toBeCloseTo(HOOK.neck + HOOK.ovWall, 9);           // 14 mm head
    expect(slot.x1 - slot.x0).toBeCloseTo(HOOK.neck + HOOK.ovWall + HOOK.slotExtra + HOOK.clr, 9);   // 14.4 mm slot
    expect(slot.y1 - slot.y0).toBeCloseTo(t + HOOK.clr, 9);
    expect(head.y1 - 24).toBeCloseTo(t + HOOK.gap + HOOK.head, 9);
  });

  it('passes the outline checks: closed, counter-clockwise, 6 mm of wood round the slot', () => {
    const asModel: Model = {
      panels: [hook, slotPlate].map((p) => ({ ...p, frame: { origin: [0, 0, 0], a: [1, 0, 0], b: [0, 1, 0], c: [0, 0, 1] }, explodeDir: [0, 0, 1] })),
      hooks: [], steps: [], hangPoint: [0, 0, 0],
    };
    expect(checkOutlines(asModel)).toEqual([]);
  });
});

describe('SVG sheets', () => {
  const plan = planExport(model, BED, 4);

  it('one file per sheet, the size of the bed, every cut drawn', () => {
    for (const s of plan.sheets) {
      const svg = exportSheetSvg(s);
      expect(svg).toContain('width="600mm" height="400mm" viewBox="0 0 600 400"');
      const cuts = s.placed.reduce((n, p) => n + 1 + p.part.holes.length, 0);
      expect(svg.match(/<polygon /g)).toHaveLength(cuts);
      expect((svg.match(/<circle /g) ?? []).length).toBe(s.placed.reduce((n, p) => n + p.part.circles.length, 0));
      expect(svg.match(/<text /g)).toHaveLength(s.placed.length);
    }
  });

  it('red cuts, blue labels, line width as set (0.1 mm by default)', () => {
    const s = plan.sheets[1];
    expect(exportSheetSvg(s)).toContain('<g fill="none" stroke="#ff0000" stroke-width="0.1">');
    expect(exportSheetSvg(s, { strokeWidth: 0.25 })).toContain('stroke-width="0.25"');
    expect(exportSheetSvg(s)).toContain('<g fill="#0000ff"');
  });
});

describe('PDF', () => {
  const text = (buf: ArrayBuffer) => Buffer.from(buf).toString('latin1');

  it('one page per sheet, each page the size of the bed', () => {
    const plan = planExport(model, BED, 4);
    const pdf = text(exportPdf(plan.sheets));
    const boxes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map((m) => [Number(m[1]) / PT, Number(m[2]) / PT]);
    expect(boxes).toHaveLength(plan.sheets.length);
    for (const [w, h] of boxes) {
      expect(w).toBeCloseTo(600, 6);
      expect(h).toBeCloseTo(400, 6);
    }
  });

  it('draws at 1:1: a 150 mm part measures 150 mm', () => {
    const part: CutPart = { id: 'p', name: 'p', outline: rect(0, 0, 150, 100), holes: [], circles: [] };
    const sheet = packSheets([part], BED).sheets[0];
    const pdf = text(exportPdf([sheet]));
    const pts = [...pdf.matchAll(/^([\d.]+) ([\d.]+) [ml]$/gm)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts).toHaveLength(4);
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    expect((Math.max(...xs) - Math.min(...xs)) / PT).toBeCloseTo(150, 6);
    expect((Math.max(...ys) - Math.min(...ys)) / PT).toBeCloseTo(100, 6);
  });

  it('red cuts, blue labels, line width as set', () => {
    const sheet = planExport(model, BED, 4).sheets[1];
    const pdf = text(exportPdf([sheet]));
    expect(pdf).toContain('1. 0. 0. RG');
    expect(pdf).toContain('0. 0. 1. rg');
    expect(pdf).toMatch(new RegExp(`^${(0.1 * PT).toFixed(6).slice(0, 7)}\\d* w$`, 'm'));
    expect(text(exportPdf([sheet], { strokeWidth: 0.25 }))).toMatch(new RegExp(`^${(0.25 * PT).toFixed(6).slice(0, 7)}\\d* w$`, 'm'));
  });
});
