// Centre of mass of a model, worked out from the parts as they will be cut: every
// outline, hook, tab, slot and hole. All parts are cut from the same sheet, so each
// part's weight is its area; its centre is the middle of its thickness.
import type { Panel, Pt, Vec3 } from './types.ts';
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

/** Where the model's weight is centred, assembled, in house coordinates. */
export function centreOfMass(panels: Panel[], thickness: number): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  let total = 0;
  for (const p of panels) {
    const { a, c: [u, v] } = panelArea(p);
    const { origin: o, a: ax, b: bx, c: cx } = p.frame;
    for (let i = 0; i < 3; i++) sum[i] += a * (o[i] + ax[i] * u + bx[i] * v + cx[i] * thickness / 2);
    total += a;
  }
  return [sum[0] / total, sum[1] / total, sum[2] / total];
}
