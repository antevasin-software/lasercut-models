// Each hook fits through its slot in the insert position; locked, the neck seats
// at the slot end, the overhang sits behind solid wood, and the receiving panel
// rests on the hook's shoulder.
import { HOOK } from '../joints/hook.ts';
import type { Model, Pt, Warning } from '../types.ts';
import { Assembly, f2 } from './geom.ts';

const HEAD_CLEARANCE = 0.04;   // the head must clear the slot by more than this when going in

export function checkHooks(model: Model, t: number): Warning[] {
  const asm = new Assembly(model, t);
  const out: Warning[] = [];
  const h2 = HOOK.neck / 2;
  const seatMax = HOOK.clr + 0.05;
  model.hooks.forEach((hk) => {
    const { carrier, receiver: recv, neckCentre: cen, outward: nd, overhangDir: od, overhang: ov } = hk;
    const names = `${asm.panel(carrier).name} into ${asm.panel(recv).name}`;
    const problems: string[] = [];
    // sa: distance along the overhang direction from the neck centre; d: out of the carrier's edge
    const pt = (sa: number, d: number, shift = 0): Pt =>
      [cen[0] + od[0] * (sa - shift) + nd[0] * d, cen[1] + od[1] * (sa - shift) + nd[1] * d];
    const gap = (p: Pt, face: number) => asm.slotGap(recv, asm.world(carrier, p, face));
    const faces = [0.0, 1.0];

    // locked: neck inside the slot, tight against the overhang end
    const seats = faces.map((f) => gap(pt(h2 - 0.01, t / 2), f));
    const badSeat = seats.find((s) => !(s > 0 && s <= seatMax));
    if (badSeat !== undefined) {
      problems.push(badSeat <= 0
        ? `the neck runs ${f2(-badSeat)} mm past the end of its slot`
        : `the neck stops ${f2(badSeat)} mm short of the end of its slot (at most ${f2(seatMax)} mm)`);
    }
    const back = Math.min(...faces.map((f) => gap(pt(-h2 + 0.01, t / 2), f)));
    if (!(back > 0)) problems.push(`the neck misses its slot by ${f2(-back)} mm`);

    // insert position (carrier shifted back by the overhang): the whole head is inside the slot
    const head = Math.min(...faces.flatMap((f) => [-h2, h2 + ov].map((sa) => gap(pt(sa, t / 2, ov), f))));
    if (!(head > HEAD_CLEARANCE)) {
      problems.push(`the head clears its slot by ${f2(head)} mm going in (needs more than ${f2(HEAD_CLEARANCE)} mm)`);
    }

    // locked: the overhang is behind solid wood, on the far side of the panel
    const landings = [h2 + 1.0, h2 + ov - 0.5].filter((sa) => !asm.onWood(recv, asm.world(carrier, pt(sa, t + HOOK.gap + 0.5))));
    if (landings.length > 0) {
      problems.push(`the ${f2(ov)} mm overhang does not land on solid wood ${f2(landings[0] - h2)} mm past the neck`);
    }

    // the receiving panel rests on the hook's shoulder: its faces at the shoulder line and t out
    const w0 = asm.local(recv, asm.world(carrier, pt(0, 0)))[2] / t;
    const w1 = asm.local(recv, asm.world(carrier, pt(0, t)))[2] / t;
    const ws = [w0, w1].map((w) => Math.round(w * 1e6) / 1e6 + 0).sort((x, y) => x - y);
    if (!(ws[0] === 0 && ws[1] === 1)) {
      problems.push(`the ${asm.panel(recv).name} sits ${f2(Math.abs(ws[0]) * t)} mm off the hook's shoulder`);
    }

    for (const p of problems) {
      out.push({ severity: 'error', message: `Hook from ${names}: ${p}.`, panels: [carrier, recv] });
    }
  });
  return out;
}
