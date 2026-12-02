// SVG cut file, written as text. Matches svg() in reference/birdhouse.py.
// Red hairlines are cuts; blue text is labels (engrave lightly or switch off).
import { packShelves } from '../layout/pack.ts';
import { pyFixed } from '../num.ts';
import type { DesignSpec, Model } from '../types.ts';

export const CUT = '#ff0000';
export const MARK = '#0000ff';

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * All parts packed into one area sheet.width wide, as tall as needed.
 * sheet.height is not used yet: splitting onto several sheets is build step 4.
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
