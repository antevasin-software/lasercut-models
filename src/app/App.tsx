import { useEffect, useMemo, useReducer, useState } from 'react';
import { defaultSpec } from '../core/templates/gabledBox.ts';
import type { DesignSpec } from '../core/types.ts';
import type { Notice } from './controls/SaveShare.tsx';
import { openShareHash } from './designFile.ts';
import { loadMachine, saveMachine } from './machine.ts';
import { recallDesign, rememberDesign } from './rememberDesign.ts';
import { DesignScreen } from './screens/DesignScreen.tsx';
import { ExportScreen } from './screens/ExportScreen.tsx';
import { InstructionsScreen } from './screens/InstructionsScreen.tsx';
import { SketchScreen } from './screens/SketchScreen.tsx';
import { designReducer } from './state.ts';
import { useModel } from './useModel.ts';
import { useChecks } from './warnings/useChecks.ts';

// The address's hash when the page opened: read once, as React may run initialisers twice.
const OPENED_WITH = location.hash;

/** The spec, model and checks live here so the design and export screens share them. */
export default function App() {
  const [machine] = useState(() => {
    const d = defaultSpec().sheet;
    return loadMachine({ bedWidth: d.width, bedHeight: d.height });
  });
  // On opening: a design in the link wins, then the one remembered in this browser, then the default.
  const [start] = useState((): { spec: DesignSpec; notice: Notice | null } => {
    const d = defaultSpec();
    const blank = { ...d, sheet: { ...d.sheet, width: machine.bedWidth, height: machine.bedHeight } };
    const linked = openShareHash(OPENED_WITH, blank);
    if (linked && !('error' in linked)) {
      return { spec: linked.spec, notice: { kind: 'info', text: 'Opened the design from the link.', notes: linked.notes } };
    }
    return {
      spec: recallDesign(blank) ?? blank,
      notice: linked && 'error' in linked ? { kind: 'error', text: linked.error } : null,
    };
  });
  const [notice, setNotice] = useState<Notice | null>(start.notice);
  const [spec, dispatch] = useReducer(designReducer, start.spec);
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
    // Take a shared design out of the address once opened, so a reload shows the latest edits, not the link again.
    if (OPENED_WITH) history.replaceState(null, '', location.pathname + location.search);
  }, []);
  useEffect(() => { rememberDesign(design); }, [design]);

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
    onSketch={() => setScreen('sketch')} notice={notice} setNotice={setNotice} />;
}
