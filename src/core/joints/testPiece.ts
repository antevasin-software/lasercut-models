// The test piece cut before every job: one wall hook and the slot it goes into,
// at the real sheet thickness, so the fit can be tried before cutting a house.
import type { CutPart } from '../layout/pack.ts';
import type { Pt } from '../types.ts';
import { rect } from '../vec.ts';
import { HOOK, hookOutline, hookSlot } from './hook.ts';

const HOOK_PLATE = { width: 30, height: 24 };
const SLOT_MARGIN = 13;    // wood each side of the slot, along its length

export function testPieces(t: number): CutPart[] {
  const ov = HOOK.ovWall;
  const { width: W, height: H } = HOOK_PLATE;
  // Hook on the top edge, which runs right to left in a counter-clockwise outline.
  const hookPart: Pt[] = [[0, 0], [W, 0], [W, H], ...hookOutline([W, H], [-1, 0], W / 2, 1, ov, t), [0, H]];

  // The slot for that hook: as long as the whole head plus the slide, as wide as the sheet plus clearance.
  const [s0, s1] = hookSlot(-HOOK.neck / 2, HOOK.neck / 2, 1, ov);
  const length = s1 - s0;
  const SW = length + 2 * SLOT_MARGIN;
  const SH = HOOK_PLATE.height;
  const across = t + HOOK.clr;
  const slot = rect(SLOT_MARGIN, (SH - across) / 2, SLOT_MARGIN + length, (SH + across) / 2);

  return [
    { id: 'testHook', name: 'test hook', outline: hookPart, holes: [], circles: [] },
    { id: 'testSlot', name: 'test slot', outline: rect(0, 0, SW, SH), holes: [slot], circles: [] },
  ];
}
