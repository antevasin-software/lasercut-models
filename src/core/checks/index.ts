// Every check on a generated gabled box. Each returns Warning[]; empty means it passed.
import type { GabledBoxDims } from '../templates/gabledBox.ts';
import type { Model, Warning } from '../types.ts';
import { checkHooks } from './hooks.ts';
import { checkOutlines } from './outlines.ts';
import { checkRidgeBeam } from './ridgeBeam.ts';
import { checkRoofFit } from './roofFit.ts';
import { checkSideTabs } from './sideTabs.ts';
import { checkSideWallLift } from './sideWallLift.ts';

export function runChecks(model: Model, dims: GabledBoxDims): Warning[] {
  return [
    ...checkOutlines(model),
    ...checkHooks(model, dims.t),
    ...checkSideTabs(model, dims),
    ...checkRidgeBeam(model, dims),
    ...checkRoofFit(model, dims).warnings,
    ...checkSideWallLift(model, dims),
  ];
}
