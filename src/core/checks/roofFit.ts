// The roof panels go on and slide down the slope without touching the hanging
// loop or each other. Samples each panel through the thickness while it is
// lowered and slid, as reference/check.py does.
import { PANEL, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Vec3, Warning } from '../types.ts';
import { Assembly, inside } from './geom.ts';

export interface RoofFitResult { warnings: Warning[]; samples: number }

export function checkRoofFit(model: Model, d: GabledBoxDims): RoofFitResult {
  const asm = new Assembly(model, d.t);
  const { t, HP } = d;
  const warnings: Warning[] = [];
  let samples = 0;

  const inLoopPlate = (P: Vec3) => {
    const r = d.loopW / 2;
    return Math.abs(P[0]) < t / 2 - 0.05 && d.loopY - r < P[1] && P[1] < d.loopY + r && P[2] > HP - 3;
  };
  const inPanel = (id: string, P: Vec3) => {
    const [u, v, w] = asm.local(id, P);
    return 0.05 < w && w < t - 0.05 && inside([u, v], asm.panel(id).outline);
  };

  const cases: [string, string | null][] = [[PANEL.roofRight, null], [PANEL.roofLeft, PANEL.roofRight]];
  for (const [id, other] of cases) {
    const panel = asm.panel(id);
    const poly = panel.outline;
    const { c: ec } = panel.frame;
    const n: Vec3 = id === PANEL.roofRight ? [-ec[0], -ec[1], -ec[2]] : ec;   // away from the house
    const uMax = Math.max(...poly.map((q) => q[0]));
    // First collision of each kind only, with the parts involved.
    const problems = new Map<'loop' | 'panel', { what: string; panels: string[] }>();
    const hit = (kind: 'loop' | 'panel', what: string, panels: string[]) => {
      if (!problems.has(kind)) problems.set(kind, { what, panels });
    };
    for (const shift of [0.0, 1.0, 2.0, 3.0, d.ovRoof]) {
      for (const lift of shift < d.ovRoof ? [0.0] : [0.0, 2.0, 5.0, 9.0]) {
        for (let i = 0; i <= Math.trunc(uMax / 2.5); i++) {
          const u = i * 2.5;
          for (let j = 0; j <= 120; j++) {
            const v = j * 0.25;
            if (!inside([u, v], poly) && !poly.some((q) => q[0] === u && q[1] === v)) continue;
            for (const w of [0.0, 0.25, 0.5, 0.75, 1.0]) {
              const Q = asm.world(id, [u, v - shift], w);
              const P: Vec3 = [Q[0] + n[0] * lift, Q[1] + n[1] * lift, Q[2] + n[2] * lift];
              const when = `slid ${shift} mm down the slope, ${lift} mm above its final place`;
              if (inLoopPlate(P)) hit('loop', `hits the hanging loop (${when})`, [id, PANEL.ridgeBeam]);
              if (other && inPanel(other, P)) hit('panel', `hits the ${asm.panel(other).name} (${when})`, [id, other]);
              samples++;
            }
          }
        }
      }
    }
    for (const { what, panels } of problems.values()) {
      warnings.push({ severity: 'error', message: `The ${panel.name} ${what} while going on.`, panels });
    }
  }
  return { warnings, samples };
}
