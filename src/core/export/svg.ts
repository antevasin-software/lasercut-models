// SVG cut files, written as text. Red lines are cuts; blue text is labels
// (engrave lightly or switch off).
import { packShelves, toSheet, type Sheet } from '../layout/pack.ts';
import { pyFixed } from '../num.ts';
import type { DesignSpec, Model } from '../types.ts';
import { labelFor } from './labels.ts';

export const CUT = '#ff0000';
export const MARK = '#0000ff';
export const DEFAULT_STROKE = 0.1;   // mm, the prototype's line width

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One sheet of the laser bed, drawn at 1:1 in millimetres. */
export function exportSheetSvg(sheet: Sheet, opts: { strokeWidth?: number } = {}): string {
  const stroke = opts.strokeWidth ?? DEFAULT_STROKE;
  const n = (x: number) => (Math.round(x * 1000) / 1000 + 0).toString();
  const { width: W, height: H } = sheet;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(W)}mm" height="${n(H)}mm" viewBox="0 0 ${n(W)} ${n(H)}">`,
    `<title>${escapeXml(sheet.title)}</title>`,
    `<g fill="none" stroke="${CUT}" stroke-width="${n(stroke)}">`,
  ];
  const labels: string[] = [];
  for (const p of sheet.placed) {
    for (const poly of [p.part.outline, ...p.part.holes]) {
      const d = poly.map((pt) => toSheet(p, pt).map(n).join(',')).join(' ');
      out.push(`<polygon points="${d}"/>`);
    }
    for (const { c, r } of p.part.circles) {
      const [cx, cy] = toSheet(p, c);
      out.push(`<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}"/>`);
    }
    const l = labelFor(p);
    labels.push(`<text x="${n(l.x)}" y="${n(l.y)}" font-size="${n(l.size)}">${escapeXml(l.text)}</text>`);
  }
  out.push('</g>');
  out.push(`<g fill="${MARK}" font-family="sans-serif" text-anchor="middle">` + labels.join('') + '</g>');
  out.push('</svg>');
  return out.join('\n');
}

/**
 * The prototype's output: all parts in one area sheet.width wide, as tall as
 * needed. Matches svg() in reference/birdhouse.py byte for byte; kept as the
 * build step 1 reference. The app exports with exportSheetSvg instead.
 */
export function exportSvg(model: Model, sheet: DesignSpec['sheet']): string {
  const { placements, width: w, height: h } = packShelves(model.panels, sheet.width, sheet.gap);
  const f2 = (x: number) => pyFixed(x, 2);
  const f3 = (x: number) => pyFixed(x, 3);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f2(w)}mm" height="${f2(h)}mm" viewBox="0 0 ${f2(w)} ${f2(h)}">`,
    `<g fill="none" stroke="${CUT}" stroke-width="0.1">`,
  ];
  const labels: string[] = [];
  for (const { panel, box, dx, shelfBottom } of placements) {
    const { x0, y0, x1, y1 } = box;
    for (const poly of [panel.outline, ...panel.holes]) {
      const d = poly.map(([x, y]) => `${f3(x + dx)},${f3(shelfBottom - (y - y0))}`).join(' ');
      out.push(`<polygon points="${d}"/>`);
    }
    for (const { c: [cx, cy], r } of panel.circles) {
      out.push(`<circle cx="${f3(cx + dx)}" cy="${f3(shelfBottom - (cy - y0))}" r="${f3(r)}"/>`);
    }
    const lx = x0 + dx + (x1 - x0) * 0.42;
    labels.push(`<text x="${f2(lx)}" y="${f2(shelfBottom - Math.min(30, (y1 - y0) * 0.2))}">${escapeXml(panel.name)}</text>`);
  }
  out.push('</g>');
  out.push(`<g fill="${MARK}" font-family="sans-serif" font-size="5">` + labels.join('') + '</g>');
  out.push('</svg>');
  return out.join('\n');
}
