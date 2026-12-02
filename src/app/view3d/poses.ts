// Where each panel is drawn in the three view modes. Pure functions over the
// model, so they can be tested without a browser.
import { appearsAt, offsetAt, presentAt } from '../../core/assembly.ts';
import type { Model, Vec3, Warning } from '../../core/types.ts';

/** Warning severities tint problem parts; 'moving' marks the parts that move in the current step. */
export type Tint = Warning['severity'] | 'moving';

/** Where to draw a panel: moved from its assembled place by offset (mm), and its colour. */
export interface Pose { offset: Vec3; tint?: Tint }

export interface Arrow { from: Vec3; dir: Vec3; length: number }

export const APPROACH = 60;    // mm: inserts and placings come in from at least this far, so the move can be seen
const ARROW = 40;              // mm: length of a slide arrow

export interface Scene { poses: Map<string, Pose>; arrows: Arrow[]; reach: number }

const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const len = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** Every panel in place, tinted by the warnings that name it. */
export function assembledScene(model: Model, tints: Map<string, Warning['severity']>): Scene {
  return pulledApartScene(model, tints, 0);
}

/** Every panel moved out along its own direction. */
export function pulledApartScene(model: Model, tints: Map<string, Warning['severity']>, explode: number): Scene {
  const poses = new Map<string, Pose>();
  for (const p of model.panels) {
    const [x, y, z] = p.explodeDir;
    poses.set(p.id, { offset: [x * explode, y * explode, z * explode], tint: tints.get(p.id) });
  }
  return { poses, arrows: [], reach: explode };
}

/**
 * Step k of the build order, t of the way through its move (0 to 1). Parts that
 * have not appeared yet are not drawn; parts that move in this step are tinted.
 */
export function stepScene(model: Model, thickness: number, k: number, t: number): Scene {
  const step = model.steps[k];
  const appears = appearsAt(model);
  const poses = new Map<string, Pose>();
  const arrows: Arrow[] = [];
  let reach = 0;
  const e = ease(Math.min(1, Math.max(0, t)));
  for (const p of model.panels) {
    if (!presentAt(appears, p.id, k)) continue;
    const before = offsetAt(model, p.id, k);
    const after = offsetAt(model, p.id, k + 1);
    const moving = step.panels.includes(p.id);
    let offset = after;
    if (moving) {
      // Inserts and placings start further back along the same line, so a 4 to 9 mm move reads on screen.
      const extra = step.kind === 'slide' ? 0 : Math.max(0, APPROACH - step.distance);
      const start: Vec3 = [
        before[0] - step.direction[0] * extra,
        before[1] - step.direction[1] * extra,
        before[2] - step.direction[2] * extra,
      ];
      offset = lerp(start, after, e);
      if (step.kind === 'slide') {
        // From the moving part's centre, as it is drawn now.
        const c = centreOf(model, p.id, thickness);
        arrows.push({ from: [c[0] + offset[0], c[1] + offset[1], c[2] + offset[2]], dir: step.direction, length: ARROW });
      }
    }
    reach = Math.max(reach, len(offset));
    poses.set(p.id, { offset, tint: moving ? 'moving' : undefined });
  }
  return { poses, arrows, reach: Math.max(reach, ARROW) };
}

/** The middle of a panel in assembled space (bounding-box centre, half way through the sheet). */
function centreOf(model: Model, id: string, thickness: number): Vec3 {
  const p = model.panels.find((q) => q.id === id)!;
  const us = p.outline.map((q) => q[0]);
  const vs = p.outline.map((q) => q[1]);
  const u = (Math.min(...us) + Math.max(...us)) / 2;
  const v = (Math.min(...vs) + Math.max(...vs)) / 2;
  const { origin: o, a, b, c } = p.frame;
  return [0, 1, 2].map((i) => o[i] + a[i] * u + b[i] * v + c[i] * thickness * 0.5) as Vec3;
}
