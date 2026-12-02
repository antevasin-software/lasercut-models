// Shelf packing, tallest first, into one area of fixed width and open height.
// A direct port of layout() in reference/birdhouse.py. Build step 4 replaces this
// with packing onto as many sheets of the bed size as needed.
import type { Panel } from '../types.ts';
import { bbox, type Bbox } from '../vec.ts';

export interface Placement {
  panel: Panel;
  box: Bbox;           // the panel outline's own bounding box
  dx: number;          // added to u
  shelfBottom: number; // v maps to shelfBottom - (v - box.y0), so the panel's bottom sits on the shelf
}

export interface Packing {
  placements: Placement[];
  width: number;
  height: number;
}

export function packShelves(panels: Panel[], sheetWidth: number, gap: number): Packing {
  const items = panels
    .map((panel) => ({ panel, box: bbox(panel.outline) }))
    .sort((p, q) => (q.box.y1 - q.box.y0) - (p.box.y1 - p.box.y0));   // stable, like Python's sorted
  const shelves: { y: number; height: number; x: number }[] = [];
  const placements: Placement[] = [];
  for (const { panel, box } of items) {
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    let sh = shelves.find((s) => s.x + w + gap <= sheetWidth && h <= s.height);
    if (!sh) {
      let y = gap;
      for (const s of shelves) y += s.height + gap;
      sh = { y, height: h, x: gap };
      shelves.push(sh);
    }
    placements.push({ panel, box, dx: sh.x - box.x0, shelfBottom: sh.y + sh.height });
    sh.x += w + gap;
  }
  const width = Math.max(...shelves.map((s) => s.x));
  let height = gap;
  for (const s of shelves) height += s.height + gap;
  return { placements, width, height };
}
