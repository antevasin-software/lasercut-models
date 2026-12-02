// Every check on a generated gabled box. Each returns Warning[]; empty means it passed.
import { deriveGabledBox, generate, type GabledBoxDims } from '../templates/gabledBox.ts';
import type { DesignSpec, Model, Warning } from '../types.ts';
import { checkAddOnRoom } from './addOnRoom.ts';
import { checkBalance } from './balance.ts';
import { checkHooks } from './hooks.ts';
import { checkOutlines } from './outlines.ts';
import { checkPerch } from './perch.ts';
import { checkRidgeBeam } from './ridgeBeam.ts';
import { checkRoofFit } from './roofFit.ts';
import { checkSideTabs } from './sideTabs.ts';
import { checkSideWallLift } from './sideWallLift.ts';
import { checkSteps } from './steps.ts';

export function runChecks(model: Model, dims: GabledBoxDims): Warning[] {
  const warnings = [
    ...checkPerch(dims),
    ...checkAddOnRoom(dims),
    ...checkOutlines(model),
    ...checkHooks(model, dims.t),
    ...checkSideTabs(model, dims),
    ...checkRidgeBeam(model, dims),
    ...checkRoofFit(model, dims).warnings,
    ...checkSideWallLift(model, dims),
    ...checkSteps(model, dims.t),
    ...checkBalance(model, dims),
  ];
  // Errors first, then cautions; otherwise in the order found.
  return [...warnings.filter((w) => w.severity === 'error'), ...warnings.filter((w) => w.severity === 'caution')];
}

/** Generates the spec and checks it. A spec that cannot be built at all comes back as one error. */
export function checkSpec(spec: DesignSpec): Warning[] {
  let model: Model;
  let dims: GabledBoxDims;
  try {
    model = generate(spec);
    dims = deriveGabledBox(spec);
  } catch (e) {
    return [{ severity: 'error', message: e instanceof Error ? e.message : String(e), panels: [] }];
  }
  try {
    return runChecks(model, dims);
  } catch (e) {
    // A check that crashes has found geometry it cannot handle: treat it as a failure, never as a pass.
    return [{ severity: 'error', message: `The checks could not finish: ${e instanceof Error ? e.message : String(e)}`, panels: [] }];
  }
}
