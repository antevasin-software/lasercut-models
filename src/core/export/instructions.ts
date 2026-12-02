// The assembly instructions: which parts there are and where to find them,
// then the steps in order. One source for the on-screen page and the PDF.
import { jsPDF } from 'jspdf';
import { bbox } from '../vec.ts';
import type { Model } from '../types.ts';
import type { ExportPlan } from './plan.ts';

export interface Instructions {
  title: string;
  before: string[];                                       // read before starting
  parts: { name: string; size: string; sheet: string }[];
  steps: string[];
}

export function instructionsFor(model: Model, plan: ExportPlan, title: string, overhang: number): Instructions {
  const sheetOf = new Map<string, string>();
  plan.sheets.forEach((s) => s.placed.forEach((p) => sheetOf.set(p.part.id, s.title)));
  const parts = model.panels.map((p) => {
    const b = bbox(p.outline);
    return {
      name: p.name,
      size: `${Math.round(b.x1 - b.x0)} × ${Math.round(b.y1 - b.y0)} mm`,
      sheet: sheetOf.get(p.id) ?? 'not placed',
    };
  });
  return {
    title,
    before: [
      `Cut the test piece first. Push the hook through the slot and slide it ${overhang} mm along: it should go in without forcing and not rattle.`,
      'No glue and no screws. Every joint is a hook that goes through a slot, then slides so the hook sits behind solid wood.',
      'Each step locks the one before, so follow them in order.',
    ],
    parts,
    steps: model.steps.map((s) => s.label),
  };
}

/** A4 portrait, plain text: parts list then numbered steps. */
export function instructionsPdf(ins: Instructions): ArrayBuffer {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: false });
  doc.setProperties({ title: ins.title, creator: 'Sketch to laser-cut' });
  const M = 18;                     // margin
  const W = 210 - 2 * M;
  const bottom = 297 - M;
  let y = M + 4;
  const lineH = (pt: number) => pt * 0.3528 * 1.35;   // pt to mm, with line spacing

  const para = (text: string, pt = 10.5, indent = 0, hang = '') => {
    doc.setFontSize(pt);
    const lines: string[] = doc.splitTextToSize(text, W - indent);
    for (let i = 0; i < lines.length; i++) {
      if (y + lineH(pt) > bottom) { doc.addPage('a4', 'portrait'); y = M + 4; }
      if (i === 0 && hang) doc.text(hang, M, y);
      doc.text(lines[i], M + indent, y);
      y += lineH(pt);
    }
  };
  const heading = (text: string) => {
    y += 3;
    doc.setFont('helvetica', 'bold');
    para(text, 13);
    doc.setFont('helvetica', 'normal');
    y += 1;
  };

  doc.setFont('helvetica', 'bold');
  para(ins.title, 18);
  doc.setFont('helvetica', 'normal');
  y += 2;
  for (const b of ins.before) para(b, 10.5, 5, '•');

  heading('Parts');
  const col = [0, 70, 120];
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  ['Part', 'Size', 'Cut from'].forEach((h, i) => doc.text(h, M + col[i], y));
  doc.setFont('helvetica', 'normal');
  y += lineH(10);
  for (const p of ins.parts) {
    if (y + lineH(10) > bottom) { doc.addPage('a4', 'portrait'); y = M + 4; }
    [p.name, p.size, p.sheet].forEach((t, i) => doc.text(t, M + col[i], y));
    y += lineH(10);
  }

  heading('Steps');
  ins.steps.forEach((s, i) => { para(s, 11, 8, `${i + 1}.`); y += 1.5; });
  return doc.output('arraybuffer');
}
