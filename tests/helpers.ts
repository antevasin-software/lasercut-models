import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pyRound } from '../src/core/num.ts';
import { defaultSpec } from '../src/core/templates/gabledBox.ts';
import type { DesignSpec } from '../src/core/types.ts';

/** The settings the Python fixtures were made with (see scripts/make-fixtures.sh). */
export const SETTINGS: Record<string, { width?: number; thickness?: number; pitch?: number }> = {
  default: {},
  width120: { width: 120 },
  width200: { width: 200 },
  thick3: { thickness: 3 },
  thick6: { thickness: 6 },
  pitch30: { pitch: 30 },
  pitch45: { pitch: 45 },
};

/** Settings where the prototype's own checks pass. At 6 mm the 6 mm overhang is not enough. */
export const VALID_SETTINGS = Object.keys(SETTINGS).filter((k) => k !== 'thick6');

/** The spec matching the prototype's command line for these settings. */
export function specFor(name: string): DesignSpec {
  const o = SETTINGS[name];
  if (!o) throw new Error(`no setting ${name}`);
  const spec = defaultSpec();
  const body = spec.bodies[0];
  if (o.width !== undefined) {
    body.width = o.width;
    body.base.porch = pyRound(o.width * 0.4, 1);   // the prototype derives the porch from the width
  }
  if (o.thickness !== undefined) spec.material.thickness = o.thickness;
  if (o.pitch !== undefined && body.roof.kind === 'gable') body.roof.pitch = o.pitch;
  return spec;
}

export function fixture(name: string): string {
  return readFileSync(fileURLToPath(new URL(`./fixtures/${name}.svg`, import.meta.url)), 'utf8');
}
