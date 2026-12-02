// "Describe a change": building the request from the design's settings, and
// applying Claude's answer through the same sliders the user has, so every value
// is clamped to its range exactly as if it had been set by hand.
import type { ChangeReply, ChangeRequest } from '../core/designChange.ts';
import { GABLED_BOX_INFO } from '../core/templates/info.ts';
import type { DesignSpec } from '../core/types.ts';
import { SLIDERS, type SliderKey } from './controls/sliders.ts';
import { designReducer } from './state.ts';

export function changeRequest(spec: DesignSpec, words: string): ChangeRequest {
  return {
    request: words,
    template: GABLED_BOX_INFO,
    settings: SLIDERS.map((d) => ({
      key: d.key, label: d.label, unit: d.unit, about: d.about, min: d.min, max: d.max, value: d.get(spec),
    })),
  };
}

export interface ChangeResult {
  spec: DesignSpec;
  changed: string[];       // "Roof overhang at the front: 20 mm → 40 mm (more shelter over the entrance)"
  unchanged: string[];     // changes that made no difference, with why
}

export function applyChange(spec: DesignSpec, reply: ChangeReply): ChangeResult {
  // In slider order, so the entrance is set before its height.
  const order = new Map(SLIDERS.map((d, i) => [d.key as string, i]));
  const changes = [...reply.changes].sort((a, b) => (order.get(a.key) ?? 0) - (order.get(b.key) ?? 0));
  let s = spec;
  const changed: string[] = [];
  const unchanged: string[] = [];
  for (const c of changes) {
    const def = SLIDERS.find((d) => d.key === c.key);
    if (!def) continue;
    const before = def.show(s);
    const next = designReducer(s, { type: 'set', key: c.key as SliderKey, value: c.value });
    const why = c.reason ? ` (${c.reason})` : '';
    if (next === s) {
      unchanged.push(`${def.label}: stays ${before}${def.disabled?.(s) ? ', as it does not apply' : ''}${why}`);
      continue;
    }
    const clamped = def.get(next) !== c.value ? `, the nearest the slider allows to ${c.value}` : '';
    changed.push(`${def.label}: ${before} → ${def.show(next)}${clamped}${why}`);
    s = next;
  }
  return { spec: s, changed, unchanged };
}
