// Packing parts onto sheets.
//
// packSheets() is what the app exports with: as many sheets of the laser bed's
// size as needed. packShelves() is the prototype's single open-ended area, kept
// so exportSvg() still reproduces reference/birdhouse.py exactly (build step 1).
import type { Panel, Pt } from '../types.ts';
import { bbox, type Bbox } from '../vec.ts';

/** Anything that gets cut: a panel of the model, or a test piece. */
export type CutPart = Pick<Panel, 'id' | 'name' | 'outline' | 'holes' | 'circles'>;

// ---------- sheets of the bed size ----------

export interface Bed { width: number; height: number; gap: number }

export interface Placed {
  part: CutPart;
  rotated: boolean;    // turned a quarter turn to fit
  box: Bbox;           // the part's own bounding box, in its (u, v)
  left: number;        // sheet x of the footprint's left edge
  bottom: number;      // sheet y of the footprint's bottom edge (sheet y runs down)
  width: number;       // footprint on the sheet
  height: number;
}

export interface Sheet {
  width: number;
  height: number;
  title: string;
  placed: Placed[];
}

export interface TooBig { part: CutPart; width: number; height: number }

/**
 * Part point (u, v), v up, to sheet point (x, y), y down from the top-left corner.
 * Both orientations keep the same handedness, so a turned part is not mirrored.
 */
export function toSheet(p: Placed, [u, v]: Pt): Pt {
  const { box: b } = p;
  return p.rotated
    ? [p.left + (b.y1 - v), p.bottom - (u - b.x0)]
    : [p.left + (u - b.x0), p.bottom - (v - b.y0)];
}

/**
 * Shelf packing, tallest first, onto as many sheets as needed. Each part keeps its
 * drawn orientation if it fits the bed that way, and is turned a quarter turn if
 * it only fits turned. Parts that fit neither way come back in tooBig.
 */
export function packSheets(parts: CutPart[], bed: Bed, title = (i: number) => `Sheet ${i + 1}`): { sheets: Sheet[]; tooBig: TooBig[] } {
  const { width: W, height: H, gap } = bed;
  const fits = (w: number, h: number) => w + 2 * gap <= W + 1e-9 && h + 2 * gap <= H + 1e-9;
  const tooBig: TooBig[] = [];
  const items: { part: CutPart; box: Bbox; rotated: boolean; w: number; h: number }[] = [];
  for (const part of parts) {
    const box = bbox(part.outline);
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    if (fits(w, h)) items.push({ part, box, rotated: false, w, h });
    else if (fits(h, w)) items.push({ part, box, rotated: true, w: h, h: w });
    else tooBig.push({ part, width: w, height: h });
  }
  items.sort((p, q) => q.h - p.h);   // stable: equal heights keep their order

  type Shelf = { y: number; height: number; x: number };
  const open: { sheet: Sheet; shelves: Shelf[]; nextY: number }[] = [];
  for (const it of items) {
    let target: { sheet: Sheet; shelf: Shelf } | undefined;
    // an existing shelf with room, on any sheet
    for (const s of open) {
      const shelf = s.shelves.find((sh) => sh.x + it.w + gap <= W + 1e-9 && it.h <= sh.height);
      if (shelf) { target = { sheet: s.sheet, shelf }; break; }
    }
    // a new shelf on an existing sheet
    if (!target) {
      const s = open.find((o) => o.nextY + it.h + gap <= H + 1e-9);
      if (s) {
        const shelf = { y: s.nextY, height: it.h, x: gap };
        s.shelves.push(shelf);
        s.nextY += it.h + gap;
        target = { sheet: s.sheet, shelf };
      }
    }
    // a new sheet
    if (!target) {
      const sheet: Sheet = { width: W, height: H, title: title(open.length), placed: [] };
      const shelf = { y: gap, height: it.h, x: gap };
      open.push({ sheet, shelves: [shelf], nextY: gap + it.h + gap });
      target = { sheet, shelf };
    }
    const { sheet, shelf } = target;
    sheet.placed.push({
      part: it.part, rotated: it.rotated, box: it.box,
      left: shelf.x, bottom: shelf.y + shelf.height, width: it.w, height: it.h,
    });
    shelf.x += it.w + gap;
  }
  return { sheets: open.map((o) => o.sheet), tooBig };
}

// ---------- the prototype's single area ----------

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

/** Shelf packing into one area of fixed width and open height. A direct port of layout() in reference/birdhouse.py. */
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
