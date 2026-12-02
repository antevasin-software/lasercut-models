// What gets exported: the test piece on a sheet of its own, then the model's
// parts packed onto as many sheets of the laser bed as needed.
import { testPieces } from '../joints/testPiece.ts';
import { packSheets, type Bed, type Sheet } from '../layout/pack.ts';
import type { Model } from '../types.ts';

export interface ExportPlan {
  sheets: Sheet[];          // sheets[0] is the test piece
  problems: string[];       // plain words; export is blocked while there are any
}

export function planExport(model: Model, bed: Bed, thickness: number): ExportPlan {
  const problems: string[] = [];
  const size = (w: number, h: number) => `${Math.round(w)} × ${Math.round(h)} mm`;
  if (!(bed.width > 0 && bed.height > 0)) {
    return { sheets: [], problems: ['Enter the laser bed width and height.'] };
  }

  const test = packSheets(testPieces(thickness), bed, () => 'Test piece: cut this first');
  const parts = packSheets(model.panels, bed, (i) => `Sheet ${i + 1}`);
  for (const { part, width, height } of [...test.tooBig, ...parts.tooBig]) {
    problems.push(`The ${part.name} (${size(width, height)}) does not fit on the ${size(bed.width, bed.height)} bed, even turned, with ${bed.gap} mm round the edge.`);
  }
  // Number the part sheets out of the total, so "Sheet 2 of 3" reads right.
  const n = parts.sheets.length;
  parts.sheets.forEach((s, i) => { s.title = `Sheet ${i + 1} of ${n}`; });
  return { sheets: [...test.sheets, ...parts.sheets], problems };
}
