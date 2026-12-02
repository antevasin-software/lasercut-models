// Laser settings that belong to the machine, not the design: remembered in this
// browser so they need entering once.
import { DEFAULT_STROKE } from '../core/export/svg.ts';

export interface Machine { bedWidth: number; bedHeight: number; stroke: number }

const KEY = 'lasercut.machine';

export function loadMachine(fallback: Omit<Machine, 'stroke'>): Machine {
  const base = { ...fallback, stroke: DEFAULT_STROKE };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Machine> | null;
    if (!saved) return base;
    const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x > 0;
    return {
      bedWidth: ok(saved.bedWidth) ? saved.bedWidth : base.bedWidth,
      bedHeight: ok(saved.bedHeight) ? saved.bedHeight : base.bedHeight,
      stroke: ok(saved.stroke) ? saved.stroke : base.stroke,
    };
  } catch {
    return base;
  }
}

export function saveMachine(m: Machine): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    // private mode or storage full: the settings just won't be remembered
  }
}
