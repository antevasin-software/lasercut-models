// PDF cut file: one page per sheet, each page the size of the laser bed, drawn
// at 1:1 with jsPDF's vector calls in millimetres. Red lines are cuts; blue
// text is labels.
import { jsPDF } from 'jspdf';
import { toSheet, type Sheet } from '../layout/pack.ts';
import { DEFAULT_STROKE } from './svg.ts';
import { labelFor } from './labels.ts';

const PT_PER_MM = 72 / 25.4;

export function exportPdf(sheets: Sheet[], opts: { strokeWidth?: number; title?: string } = {}): ArrayBuffer {
  if (sheets.length === 0) throw new Error('There are no sheets to export.');
  const stroke = opts.strokeWidth ?? DEFAULT_STROKE;
  const orient = (s: Sheet) => (s.width > s.height ? 'landscape' : 'portrait');
  const first = sheets[0];
  const doc = new jsPDF({ unit: 'mm', format: [first.width, first.height], orientation: orient(first), compress: false });
  doc.setProperties({ title: opts.title ?? 'Laser-cut parts', creator: 'Sketch to laser-cut' });

  sheets.forEach((sheet, i) => {
    if (i > 0) doc.addPage([sheet.width, sheet.height], orient(sheet));
    doc.setDrawColor(255, 0, 0);
    doc.setLineWidth(stroke);
    for (const p of sheet.placed) {
      for (const poly of [p.part.outline, ...p.part.holes]) {
        const pts = poly.map((pt) => toSheet(p, pt));
        const steps = pts.slice(1).map(([x, y], k) => [x - pts[k][0], y - pts[k][1]]);
        doc.lines(steps, pts[0][0], pts[0][1], [1, 1], 'S', true);
      }
      for (const { c, r } of p.part.circles) {
        const [cx, cy] = toSheet(p, c);
        doc.circle(cx, cy, r, 'S');
      }
    }
    doc.setTextColor(0, 0, 255);
    for (const p of sheet.placed) {
      const l = labelFor(p);
      doc.setFontSize(l.size * PT_PER_MM);
      doc.text(l.text, l.x, l.y, { align: 'center' });
    }
  });
  return doc.output('arraybuffer');
}
