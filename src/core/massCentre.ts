// Centre of mass of a model, worked out from the parts as they will be cut: every
// outline, hook, tab, slot and hole. All parts are cut from the same sheet, so each
// part's weight is its area; its centre is the middle of its thickness. Loads, such
// as food in a tray, are added as point weights.
import type { Panel, Pt, Vec3 } from './types.ts';

/** Grams per cubic millimetre of the sheet: birch plywood, about 680 kg/m³. MDF is
 * about 750, poplar ply about 450; only matters when a load is added. */
export const SHEET_DENSITY = 0.00068;

/** A weight that is not a part: grams, at a point in house coordinates. */
export interface Load { grams: number; at: Vec3 }
import { area } from './vec.ts';

/** Area and centroid of a closed outline (either winding; the area is returned positive). */
function polygon(poly: Pt[]): { a: number; c: Pt } {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const k = x0 * y1 - x1 * y0;
    a += k;
    cx += (x0 + x1) * k;
    cy += (y0 + y1) * k;
  }
  a /= 2;
  return { a: Math.abs(a), c: [cx / (6 * a), cy / (6 * a)] };
}

/** Area and centroid of a part in its own plane: the outline less its slots and round holes. */
export function panelArea(p: Panel): { a: number; c: Pt } {
  const pieces = [
    { ...polygon(p.outline), k: 1 },
    ...p.holes.filter((h) => area(h) !== 0).map((h) => ({ ...polygon(h), k: -1 })),
    ...p.circles.map(({ c, r }) => ({ a: Math.PI * r * r, c, k: -1 })),
  ];
  let a = 0;
  let u = 0;
  let v = 0;
  for (const q of pieces) {
    a += q.k * q.a;
    u += q.k * q.a * q.c[0];
    v += q.k * q.a * q.c[1];
  }
  return { a, c: [u / a, v / a] };
}

/** Where the model's weight is centred, assembled, in house coordinates, and its weight in grams. */
export function centreOfMass(panels: Panel[], thickness: number, loads: Load[] = []): { at: Vec3; grams: number } {
  const sum: Vec3 = [0, 0, 0];
  let total = 0;
  const add = (g: number, at: Vec3) => {
    for (let i = 0; i < 3; i++) sum[i] += g * at[i];
    total += g;
  };
  for (const p of panels) {
    const { a, c: [u, v] } = panelArea(p);
    const { origin: o, a: ax, b: bx, c: cx } = p.frame;
    add(a * thickness * SHEET_DENSITY, [0, 1, 2].map((i) => o[i] + ax[i] * u + bx[i] * v + cx[i] * thickness / 2) as Vec3);
  }
  for (const l of loads) if (l.grams > 0) add(l.grams, l.at);
  return { at: [sum[0] / total, sum[1] / total, sum[2] / total], grams: total };
}
