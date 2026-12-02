// Room for the add-ons on the front: the canopy's brackets beside the entrance
// and under the roof, and the perch clear of the tray. The outline and hook
// checks catch some of these in terms of slots; these say what to change.
import { CANOPY_IDS, canopyLayout } from '../addOns/canopy.ts';
import { PERCH_PANEL, perchLayout } from '../addOns/perch.ts';
import { TRAY_PANEL, trayLayout } from '../addOns/tray.ts';
import { HOOK } from '../joints/hook.ts';
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { Warning } from '../types.ts';
import { f1 } from './geom.ts';
import { MIN_WOOD } from './outlines.ts';

const TOL = 1e-9;

export function checkAddOnRoom(p: GabledBoxDims): Warning[] {
  const out: Warning[] = [];
  const err = (message: string, panels: string[]) => out.push({ severity: 'error', message, panels });

  if (p.canopyD > 0) {
    const { bx, half, zp, t } = canopyLayout(p);
    // Beside the entrance: each bracket's slot, with wood round it, inside the side walls,
    // so its hook clears them and its slot clears theirs.
    const slotOuter = bx + t / 2 + HOOK.clr / 2;
    const room = p.xs - HOOK.clr / 2 - MIN_WOOD;
    if (slotOuter > room + TOL) {
      err(`No room for the canopy brackets beside the entrance: they need ${f1(slotOuter - room)} mm more width between the entrance and the side walls. Make the entrance smaller or the house wider, or take the canopy off.`,
        [...CANOPY_IDS, 'front']);
    }
    // Under the roof: the plate, laid on from above, and the brackets, hooked on from higher up.
    const roofAt = (x: number) => p.HW + (p.W / 2 - x) * Math.tan(p.th);
    const short = Math.max(zp + 2 * t - roofAt(half), zp + p.ov - roofAt(bx)) + 0.5;
    if (short > TOL) {
      err(`No room for the canopy under the roof: it needs ${f1(short)} mm more height above the entrance. Lower the entrance or make it smaller, or take the canopy off.`,
        [...CANOPY_IDS, 'roofRight', 'roofLeft']);
    }
  }

  if (p.perchL > 0 && p.trayH > 0) {
    const { yA, H } = trayLayout(p);
    const { z0 } = perchLayout(p);
    // The perch slides down onto its hook last, from the overhang higher: its underside must clear the tray front.
    if (p.perchL > -yA - TOL && z0 < H + 0.5) {
      err(`The perch reaches over the tray front and sits too low to clear it. Shorten the perch to under ${f1(-yA)} mm, raise the entrance, or lower the tray.`,
        [PERCH_PANEL, TRAY_PANEL.front]);
    }
  }
  return out;
}

