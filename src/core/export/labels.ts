// Where each part's name goes: centred across the part, a little above its
// bottom edge, as in the prototype. Shared by the SVG and the PDF so they match.
import type { Placed } from '../layout/pack.ts';

export const LABEL_SIZE = 5;   // mm, the prototype's font size

export interface Label { text: string; x: number; y: number; size: number }

/** x is the centre of the text; y its baseline. */
export function labelFor(p: Placed): Label {
  const text = p.part.name;
  // A sans-serif character is about 0.55 of the font size wide; shrink to fit small parts.
  const size = Math.min(LABEL_SIZE, (0.8 * p.width) / (0.55 * Math.max(1, text.length)), 0.35 * p.height);
  return {
    text,
    x: p.left + p.width / 2,
    y: p.bottom - Math.min(30, p.height * 0.2),
    size,
  };
}
