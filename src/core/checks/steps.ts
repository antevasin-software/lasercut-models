// The assembly steps are possible: replaying them, every hook starts clear of
// its slot, goes straight in along its outward direction until the head is
// through, then slides the overhang distance and ends locked. The steps view
// animates these same steps, so it cannot show a move the hooks do not allow.
import { appearsAt, offsetAt, presentAt } from '../assembly.ts';
import { hookDepth } from '../joints/hook.ts';
import type { Model, Pt, Vec3, Warning } from '../types.ts';
import { f1 } from './geom.ts';

const TOL = 1e-6;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);

export function checkSteps(model: Model, t: number): Warning[] {
  const out: Warning[] = [];
  const appears = appearsAt(model);
  const byId = new Map(model.panels.map((p) => [p.id, p]));
  const n = model.steps.length;

  for (const p of model.panels) {
    if (!appears.has(p.id)) {
      out.push({ severity: 'error', message: `No assembly step puts the ${p.name} in place.`, panels: [p.id] });
    }
  }
  model.steps.forEach((s, k) => {
    if (s.kind === 'place' && s.distance !== 0) {
      out.push({ severity: 'error', message: `Step ${k + 1} places parts but also moves them ${f1(s.distance)} mm.`, panels: s.panels });
    }
  });

  const depth = hookDepth(t);
  for (const h of model.hooks) {
    const carrier = byId.get(h.carrier);
    const receiver = byId.get(h.receiver);
    if (!carrier || !receiver || !appears.has(h.carrier) || !appears.has(h.receiver)) continue;
    const names = `${carrier.name} into ${receiver.name}`;
    const fail = (why: string) => out.push({
      severity: 'error', message: `Assembly steps: the hook from ${names} ${why}.`, panels: [h.carrier, h.receiver],
    });

    // The hook's outward and overhang directions in assembled space.
    const inWorld = (v: Pt): Vec3 => {
      const { a, b } = carrier.frame;
      return [a[0] * v[0] + b[0] * v[1], a[1] * v[0] + b[1] * v[1], a[2] * v[0] + b[2] * v[1]];
    };
    const nd = inWorld(h.outward);
    const od = inWorld(h.overhangDir);

    // Where the carrier is relative to the receiver, at the start of each step once both are in view, and at the end.
    const rel: { k: number; r: Vec3 }[] = [];
    for (let k = 0; k <= n; k++) {
      if (k < n && !(presentAt(appears, h.carrier, k) && presentAt(appears, h.receiver, k))) continue;
      rel.push({ k, r: sub(offsetAt(model, h.carrier, k), offsetAt(model, h.receiver, k)) });
    }

    // Express each relative position as: s back along the outward direction, q along the overhang direction.
    // Locked is (0, ov); the head just through, ready to slide, is (0, 0) shifted back by ov: r = -ov*od.
    const parts = rel.map(({ k, r }) => {
      const x: Vec3 = [r[0] + h.overhang * od[0], r[1] + h.overhang * od[1], r[2] + h.overhang * od[2]];
      const s = -dot(x, nd);
      const q = dot(x, od);
      const rest = len([x[0] + s * nd[0] - q * od[0], x[1] + s * nd[1] - q * od[1], x[2] + s * nd[2] - q * od[2]]);
      return { k, s, q, rest };
    });

    const end = parts[parts.length - 1];
    if (end.rest > TOL || Math.abs(end.s) > TOL || Math.abs(end.q - h.overhang) > TOL) {
      fail('does not end locked');
      continue;
    }
    if (parts.some((p) => p.rest > TOL)) {
      fail('moves sideways to its slot at some step');
      continue;
    }
    const first = parts[0];
    if (first.s < depth - TOL) {
      fail(`is already ${f1(depth - first.s)} mm into its slot when the two parts first meet`);
      continue;
    }
    if (Math.abs(first.q) > TOL) {
      fail(`meets its slot ${f1(Math.abs(first.q))} mm out of line with the open end, so its head would hit solid wood going in`);
      continue;
    }
    // Phase one: straight in (s falls to 0) with no slide (q stays 0). Phase two: slide (q rises to ov) fully in (s stays 0).
    let phase = 1;
    let ok = true;
    for (let i = 0; i < parts.length && ok; i++) {
      const p = parts[i];
      const prev = parts[i - 1];
      if (phase === 1) {
        if (Math.abs(p.q) > TOL) {
          // The slide may only start from the head-through position. Each step is a straight move,
          // so a step that both pushes in and slides would cut the corner through solid wood.
          ok = prev !== undefined && Math.abs(prev.s) <= TOL && Math.abs(p.s) <= TOL;
          if (!ok) fail(`slides before its head is through the slot (step ${p.k})`);
          phase = 2;
        } else if (prev && p.s > prev.s + TOL) {
          ok = false;
          fail(`is pulled back out of its slot at step ${p.k}`);
        }
      }
      if (phase === 2 && ok) {
        if (Math.abs(p.s) > TOL) { ok = false; fail(`comes out of its slot while sliding (at step ${p.k})`); }
        else if (prev && p.q < prev.q - TOL) { ok = false; fail(`slides back the wrong way at step ${p.k}`); }
      }
    }
  }
  // Two hooks join most pairs of parts and fail together: say it once.
  const seen = new Set<string>();
  return out.filter((w) => !seen.has(w.message) && seen.add(w.message));
}
