// Saving, opening and sharing designs. A design is saved as its settings (the
// slider values, by key) and opened by applying them through the sliders, so a
// file or link can only ever give a design the app can build. Design in
// docs/save-and-share.md. Pure functions: no DOM here.
import { defaultSpec } from '../core/templates/gabledBox.ts';
import type { DesignSpec } from '../core/types.ts';
import { SLIDERS, type SliderKey } from './controls/sliders.ts';
import { designReducer } from './state.ts';

export const FORMAT = 'lasercut-design';
export const VERSION = 1;
export const TEMPLATE = 'gabledBox';
export const HASH_KEY = 'design';

export type Settings = Partial<Record<SliderKey, number>>;

export interface DesignFile {
  format: typeof FORMAT;
  version: typeof VERSION;
  template: typeof TEMPLATE;
  settings: Settings;
}

export type Opened = { spec: DesignSpec; notes: string[] } | { error: string };

/** Every setting of the design. */
export function settingsOf(spec: DesignSpec): Record<SliderKey, number> {
  return Object.fromEntries(SLIDERS.map((d) => [d.key, d.get(spec)])) as Record<SliderKey, number>;
}

/** The design as a file's text: every setting, readable. */
export function designFileText(spec: DesignSpec): string {
  const file: DesignFile = { format: FORMAT, version: VERSION, template: TEMPLATE, settings: settingsOf(spec) };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** A name for the saved file, from the main sizes. */
export function designFileName(spec: DesignSpec): string {
  const s = settingsOf(spec);
  return `house-${Math.round(s.width)}mm.design.json`;
}

/**
 * Opens a design from parsed JSON. `current` gives the sheet (the laser bed),
 * which belongs to the machine, not the design.
 */
export function openDesign(data: unknown, current: DesignSpec): Opened {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { error: 'This is not a design file.' };
  const f = data as Record<string, unknown>;
  if (f.format !== FORMAT) return { error: 'This is not a design file.' };
  if (typeof f.version !== 'number' || f.version > VERSION) {
    return { error: 'This design was saved by a newer version of the app, so it cannot be opened here.' };
  }
  if (f.template !== TEMPLATE) return { error: `This design uses a template this app does not have (${String(f.template)}).` };
  const settings = f.settings;
  if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) return { error: 'This design file has no settings.' };

  const given = settings as Record<string, unknown>;
  const notes: string[] = [];
  const known = new Set<string>(SLIDERS.map((d) => d.key));
  const unknown = Object.keys(given).filter((k) => !known.has(k));
  if (unknown.length > 0) notes.push(`Not recognised, so left out: ${unknown.join(', ')}.`);

  let spec: DesignSpec = { ...defaultSpec(), sheet: current.sheet };
  for (const d of SLIDERS) {
    if (!(d.key in given)) continue;
    const v = given[d.key];
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      notes.push(`${d.label}: "${String(v)}" is not a number, so it was left at ${d.show(spec)}.`);
      continue;
    }
    if (d.disabled?.(spec)) continue;   // e.g. the entrance height with no entrance: nothing to set
    spec = designReducer(spec, { type: 'set', key: d.key, value: v });
    const got = d.get(spec);
    if (Math.abs(got - v) > 1e-9) notes.push(`${d.label}: ${v} ${d.unit} is outside what the app allows, so it is ${d.show(spec)}.`);
  }
  return { spec, notes };
}

/** Opens a design from a file's text. */
export function openDesignText(text: string, current: DesignSpec): Opened {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'This is not a design file.' };
  }
  return openDesign(data, current);
}

// ---------- share links ----------

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** The part of a share link after '#': only the settings that differ from the default. */
export function shareHash(spec: DesignSpec): string {
  const now = settingsOf(spec);
  const base = settingsOf(defaultSpec());
  const settings: Settings = {};
  for (const d of SLIDERS) if (now[d.key] !== base[d.key]) settings[d.key] = now[d.key];
  // Turning a part on can give its own settings values other than the default (a new
  // tray allows for seed, say), so a setting left at the default may not come back.
  // Open what the link would give and add any setting that differs.
  const file: DesignFile = { format: FORMAT, version: VERSION, template: TEMPLATE, settings };
  const opened = openDesign(file, spec);
  if ('spec' in opened) {
    const back = settingsOf(opened.spec);
    for (const d of SLIDERS) if (back[d.key] !== now[d.key]) settings[d.key] = now[d.key];
  }
  return `${HASH_KEY}=${toBase64Url(JSON.stringify(file))}`;
}

/** Reads a design from a location hash ('#design=...'). Null when the hash holds no design. */
export function openShareHash(hash: string, current: DesignSpec): Opened | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = params.get(HASH_KEY);
  if (code === null) return null;
  let text: string;
  try {
    text = fromBase64Url(code);
  } catch {
    return { error: 'This link is damaged: the design in it cannot be read.' };
  }
  const opened = openDesignText(text, current);
  return 'error' in opened && opened.error === 'This is not a design file.'
    ? { error: 'This link is damaged: the design in it cannot be read.' }
    : opened;
}
