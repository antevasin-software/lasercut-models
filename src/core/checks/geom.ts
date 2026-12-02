// Geometry helpers shared by the checks. Ported from reference/check.py.
import type { Model, Panel, Pt, Vec3 } from '../types.ts';

export function crosses(poly: Pt[]): boolean {
  const ccw = (A: Pt, B: Pt, C: Pt) => (C[1] - A[1]) * (B[0] - A[0]) - (B[1] - A[1]) * (C[0] - A[0]);
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const A = poly[i], B = poly[(i + 1) % n], C = poly[j], E = poly[(j + 1) % n];
      if (ccw(A, B, C) * ccw(A, B, E) < -1e-9 && ccw(C, E, A) * ccw(C, E, B) < -1e-9) return true;
    }
  }
  return false;
}

/** Point in polygon, even-odd rule. */
export function inside(pt: Pt, poly: Pt[]): boolean {
  const [x, y] = pt;
  let r = false;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    if ((y0 > y) !== (y1 > y) && x < (x1 - x0) * (y - y0) / (y1 - y0) + x0) r = !r;
  }
  return r;
}

/** Distance from P to the segment AB. */
export function segDist(P: Pt, A: Pt, B: Pt): number {
  const vx = B[0] - A[0], vy = B[1] - A[1], wx = P[0] - A[0], wy = P[1] - A[1];
  const u = Math.max(0, Math.min(1, (vx * wx + vy * wy) / (vx * vx + vy * vy)));
  return Math.hypot(P[0] - A[0] - u * vx, P[1] - A[1] - u * vy);
}

export function edges(poly: Pt[]): [Pt, Pt][] {
  return poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
}

/** Looks panels up by id and moves points between panel and assembled space. */
export class Assembly {
  private byId: Map<string, Panel>;
  readonly t: number;

  constructor(model: Model, t: number) {
    this.byId = new Map(model.panels.map((p) => [p.id, p]));
    this.t = t;
  }

  panel(id: string): Panel {
    const p = this.byId.get(id);
    if (!p) throw new Error(`no panel ${id}`);
    return p;
  }

  /** Panel point (u, v) at depth w (0..1 through the sheet) to assembled space. */
  world(id: string, pt: Pt, w = 0.5): Vec3 {
    const { origin: o, a, b, c } = this.panel(id).frame;
    const out: Vec3 = [0, 0, 0];
    for (let i = 0; i < 3; i++) out[i] = o[i] + a[i] * pt[0] + b[i] * pt[1] + c[i] * this.t * w;
    return out;
  }

  /** Assembled point to (u, v, depth in mm) on the panel. */
  local(id: string, P: Vec3): Vec3 {
    const { origin: o, a, b, c } = this.panel(id).frame;
    const d = [P[0] - o[0], P[1] - o[1], P[2] - o[2]];
    const dot = (e: Vec3) => e[0] * d[0] + e[1] * d[1] + e[2] * d[2];
    return [dot(a), dot(b), dot(c)];
  }

  /** > 0: P is inside a slot of the panel, by that margin. < 0: P is over solid wood (or off the part). */
  slotGap(id: string, P: Vec3): number {
    const [u, v] = this.local(id, P);
    let best = -1e9;
    for (const h of this.panel(id).holes) {
      const xs = h.map((q) => q[0]);
      const ys = h.map((q) => q[1]);
      best = Math.max(best, Math.min(u - Math.min(...xs), Math.max(...xs) - u, v - Math.min(...ys), Math.max(...ys) - v));
    }
    return best;
  }

  onWood(id: string, P: Vec3): boolean {
    const [u, v] = this.local(id, P);
    return inside([u, v], this.panel(id).outline) && this.slotGap(id, P) < -0.5;
  }
}

/** Numbers for messages: one or two decimals, and never "-0.0". */
export const f1 = (x: number) => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1);
export const f2 = (x: number) => (Math.abs(x) < 0.005 ? 0 : x).toFixed(2);

/** Closest approach of two closed polylines, 0 if they touch or one is inside the other. */
export function polyDistance(p: Pt[], q: Pt[]): number {
  if (p.some((pt) => inside(pt, q)) || q.some((pt) => inside(pt, p))) return 0;
  let best = Infinity;
  for (const pt of p) for (const [A, B] of edges(q)) best = Math.min(best, segDist(pt, A, B));
  for (const pt of q) for (const [A, B] of edges(p)) best = Math.min(best, segDist(pt, A, B));
  return best;
}
