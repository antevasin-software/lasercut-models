import { useEffect, useMemo, useReducer, useState } from 'react';
import { defaultSpec } from '../core/templates/gabledBox.ts';
import { loadMachine, saveMachine } from './machine.ts';
import { DesignScreen } from './screens/DesignScreen.tsx';
import { ExportScreen } from './screens/ExportScreen.tsx';
import { InstructionsScreen } from './screens/InstructionsScreen.tsx';
import { SketchScreen } from './screens/SketchScreen.tsx';
import { designReducer } from './state.ts';
import { useModel } from './useModel.ts';
import { useChecks } from './warnings/useChecks.ts';

/** The spec, model and checks live here so the design and export screens share them. */
export default function App() {
  const [machine] = useState(() => {
    const d = defaultSpec().sheet;
    return loadMachine({ bedWidth: d.width, bedHeight: d.height });
  });
  const [spec, dispatch] = useReducer(designReducer, undefined, () => {
    const s = defaultSpec();
    return { ...s, sheet: { ...s.sheet, width: machine.bedWidth, height: machine.bedHeight } };
  });
  const [stroke, setStroke] = useState(machine.stroke);
  const [screen, setScreen] = useState<'design' | 'export' | 'instructions' | 'sketch'>('design');
  // The bed size is part of the spec but changes neither the model nor the checks:
  // keep the same object while only the sheet changes, so neither reruns.
  // (spec is left out of the dependencies on purpose; the fields listed are everything but the sheet.)
  const { version, material, joints, bodies, features, addOns } = spec;
  const design = useMemo(() => spec, [version, material, joints, bodies, features, addOns]);
  const built = useModel(design);
  const checks = useChecks(design);

  useEffect(() => {
    saveMachine({ bedWidth: spec.sheet.width, bedHeight: spec.sheet.height, stroke });
  }, [spec.sheet.width, spec.sheet.height, stroke]);

  if (screen === 'sketch') {
    return <SketchScreen spec={spec} onBack={() => setScreen('design')}
      onUse={(next) => { dispatch({ type: 'load', spec: next }); setScreen('design'); }} />;
  }
  if (screen === 'instructions' && built.current) {
    return <InstructionsScreen spec={spec} model={built.current} onBack={() => setScreen('export')} />;
  }
  if (screen === 'export' || screen === 'instructions') {
    return <ExportScreen spec={spec} dispatch={dispatch} built={built} checks={checks}
      stroke={stroke} setStroke={setStroke} onBack={() => setScreen('design')} onInstructions={() => setScreen('instructions')} />;
  }
  return <DesignScreen spec={spec} dispatch={dispatch} built={built} checks={checks} onExport={() => setScreen('export')}
    onSketch={() => setScreen('sketch')} />;
}
