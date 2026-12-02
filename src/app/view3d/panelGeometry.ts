// Turns a core Panel into three.js geometry and a placement. The core decides
// every shape and position; this file only translates it.
import { ExtrudeGeometry, Matrix4, Path, Quaternion, Shape, Vector2, Vector3 } from 'three';
import type { Model, Panel, Vec3 } from '../../core/types.ts';

/** The panel's outline, slots and round holes, extruded to the sheet thickness. */
export function panelGeometry(panel: Panel, thickness: number): ExtrudeGeometry {
  const shape = new Shape(panel.outline.map(([u, v]) => new Vector2(u, v)));
  for (const hole of panel.holes) shape.holes.push(new Path(hole.map(([u, v]) => new Vector2(u, v))));
  for (const { c: [cu, cv], r } of panel.circles) {
    const p = new Path();
    p.absarc(cu, cv, r, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 48 });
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
