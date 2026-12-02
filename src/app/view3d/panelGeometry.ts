// Turns a core Panel into three.js geometry and a placement. The core decides
// every shape and position; this file only translates it.
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Quaternion, Shape, Vector2, Vector3 } from 'three';
import type { Model, Panel, Pt, Vec3 } from '../../core/types.ts';

/** The panel's outline, slots and round holes, extruded to the sheet thickness. */
export function panelGeometry(panel: Panel, thickness: number): ExtrudeGeometry {
  const shape = new Shape(panel.outline.map(([u, v]) => new Vector2(u, v)));
  for (const hole of panel.holes) shape.holes.push(new Path(hole.map(([u, v]) => new Vector2(u, v))));
  for (const { c: [cu, cv], r } of panel.circles) {
    const p = new Path();
    p.absarc(cu, cv, r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: CIRCLE_SEGMENTS });
}

const CIRCLE_SEGMENTS = 48;
const CORNER = (20 * Math.PI) / 180;   // a turn sharper than this is a corner, drawn through the thickness

/**
 * The panel's edges, taken from its outline, slots and round holes: each loop on
 * both faces, plus a line through the thickness at every real corner. Drawn from
 * the panel data rather than found from the mesh, whose triangulation links holes
 * with zero-width cuts that would otherwise show as stray lines across the face.
 */
export function panelEdges(panel: Panel, thickness: number): BufferGeometry {
  const loops: { pts: Pt[]; corners: boolean }[] = [
    { pts: panel.outline, corners: true },
    ...panel.holes.map((pts) => ({ pts, corners: true })),
    ...panel.circles.map(({ c: [cu, cv], r }) => ({
      pts: Array.from({ length: CIRCLE_SEGMENTS }, (_, i): Pt => {
        const a = (2 * Math.PI * i) / CIRCLE_SEGMENTS;
        return [cu + r * Math.cos(a), cv + r * Math.sin(a)];
      }),
      corners: false,     // a round hole has no corners
    })),
  ];
  const xyz: number[] = [];
  const line = (a: Pt, az: number, b: Pt, bz: number) => xyz.push(a[0], a[1], az, b[0], b[1], bz);
  for (const { pts, corners } of loops) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const q = pts[(i + 1) % n];
      line(p, 0, q, 0);
      line(p, thickness, q, thickness);
      if (corners && turn(pts[(i - 1 + n) % n], p, q) > CORNER) line(p, 0, p, thickness);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  return g;
}

/** How far the direction changes at b, going from a through b to c, in radians. */
function turn(a: Pt, b: Pt, c: Pt): number {
  const u = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const v = Math.atan2(c[1] - b[1], c[0] - b[0]);
  const d = Math.abs(v - u) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}

/**
 * Position and rotation for the extruded panel. Extrusion runs along local z from 0
 * to the thickness, so local (u, v, z) maps to origin + a*u + b*v + c*z, matching the
 * frame in the data model.
 */
export function panelPlacement(panel: Panel): { position: Vector3; quaternion: Quaternion } {
  const { origin, a, b, c } = panel.frame;
  const m = new Matrix4().makeBasis(new Vector3(...a), new Vector3(...b), new Vector3(...c));
  m.setPosition(new Vector3(...origin));
  const position = new Vector3();
  const quaternion = new Quaternion();
  m.decompose(position, quaternion, new Vector3());
  return { position, quaternion };
}

/** Centre and radius of the assembled model's bounding box, in model coordinates (z up). */
export function modelBounds(model: Model): { centre: Vec3; radius: number } {
  const lo: Vec3 = [Infinity, Infinity, Infinity];
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { outline, frame: { origin: o, a, b } } of model.panels) {
    for (const [u, v] of outline) {
      for (let i = 0; i < 3; i++) {
        const x = o[i] + a[i] * u + b[i] * v;
        lo[i] = Math.min(lo[i], x);
        hi[i] = Math.max(hi[i], x);
      }
    }
  }
  return {
    centre: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2],
    radius: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2,
  };
}
