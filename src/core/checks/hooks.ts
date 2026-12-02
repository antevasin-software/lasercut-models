// Each hook fits through its slot in the insert position; locked, the neck seats
// at the slot end, the overhang sits behind solid wood, and the receiving panel
// rests on the hook's shoulder.
import { HOOK } from '../joints/hook.ts';
import type { Model, Pt, Warning } from '../types.ts';
import { Assembly } from './geom.ts';

export function checkHooks(model: Model, t: number): Warning[] {
  const asm = new Assembly(model, t);
  const out: Warning[] = [];
  const h2 = HOOK.neck / 2;
  model.hooks.forEach((hk) => {
    const { carrier, receiver: recv, neckCentre: cen, outward: nd, overhangDir: od, overhang: ov } = hk;
    const names = `${asm.panel(carrier).name} to ${asm.panel(recv).name}`;
    const problems = new Set<string>();
    // sa: distance along the overhang direction from the neck centre; d: out of the carrier's edge
    const pt = (sa: number, d: number, shift = 0): Pt =>
      [cen[0] + od[0] * (sa - shift) + nd[0] * d, cen[1] + od[1] * (sa - shift) + nd[1] * d];
    for (const face of [0.0, 1.0]) {
      // locked: neck inside the slot, tight against the overhang end
      const seat = asm.slotGap(recv, asm.world(carrier, pt(h2 - 0.01, t / 2), face));
      if (!(seat > 0 && seat <= HOOK.clr + 0.05)) problems.add('the neck does not seat at the end of its slot');
      if (!(asm.slotGap(recv, asm.world(carrier, pt(-h2 + 0.01, t / 2), face)) > 0)) {
        problems.add('the neck does not fit in its slot');
      }
      // insert position (carrier shifted back by the overhang): the whole head is inside the slot
      for (const sa of [-h2, h2 + ov]) {
        if (!(asm.slotGap(recv, asm.world(carrier, pt(sa, t / 2, ov), face)) > 0.04)) {
          problems.add('the head does not fit through its slot');
        }
      }
    }
    // locked: the overhang is behind solid wood, on the far side of the panel
    for (const sa of [h2 + 1.0, h2 + ov - 0.5]) {
      if (!asm.onWood(recv, asm.world(carrier, pt(sa, t + HOOK.gap + 0.5)))) {
        problems.add('the head does not land on solid wood');
      }
    }
    const w0 = asm.local(recv, asm.world(carrier, pt(0, 0)))[2] / t;
    const w1 = asm.local(recv, asm.world(carrier, pt(0, t)))[2] / t;
    const ws = [w0, w1].map((w) => Math.round(w * 1e6) / 1e6 + 0).sort((x, y) => x - y);
    if (!(ws[0] === 0 && ws[1] === 1)) problems.add('the receiving panel does not rest on the hook shoulder');
    for (const p of problems) {
      out.push({ severity: 'error', message: `Hook from ${names}: ${p}.`, panels: [carrier, recv] });
    }
  });
  return out;
}
