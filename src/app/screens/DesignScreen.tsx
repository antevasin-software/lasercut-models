import { useMemo, useReducer, useRef, useState } from 'react';
import { generate } from '../../core/templates/gabledBox.ts';
import type { Model } from '../../core/types.ts';
import { DesignControls } from '../controls/DesignControls.tsx';
import { ExportButton } from '../controls/ExportButton.tsx';
import { Slider } from '../controls/Slider.tsx';
import { designReducer, initialSpec } from '../state.ts';
import { View3D } from '../view3d/View3D.tsx';
import { tintsFor, useChecks } from '../warnings/useChecks.ts';
import { WarningsBadge } from '../warnings/WarningsBadge.tsx';

const MAX_EXPLODE = 80;   // mm

export function DesignScreen() {
  const [spec, dispatch] = useReducer(designReducer, undefined, initialSpec);
  const [explode, setExplode] = useState(0);
  const [listOpen, setListOpen] = useState(false);

  // Regenerate on every change. If a spec cannot be built, keep showing the last
  // model that could, and say why.
  const lastGood = useRef<Model | null>(null);
  const { model, error } = useMemo(() => {
    try {
      const m = generate(spec);
      lastGood.current = m;
      return { model: m, error: null };
    } catch (e) {
      return { model: lastGood.current, error: e instanceof Error ? e.message : String(e) };
    }
  }, [spec]);

  // The checks run in a worker and catch up a moment after each change.
  const checks = useChecks(spec);
  const tints = useMemo(() => tintsFor(checks.warnings), [checks.warnings]);

  return (
    <div className="design-screen">
      <section className="view" aria-label="3D model">
        {model && <View3D model={model} thickness={spec.material.thickness} explode={explode} tints={tints} />}
        <WarningsBadge checks={checks} open={listOpen} onToggle={() => setListOpen((o) => !o)} />
        <div className="view-bar">
          <Slider
            label="Pull apart"
            shown={explode === 0 ? 'assembled' : `${explode} mm`}
            value={explode}
            min={0}
            max={MAX_EXPLODE}
            step={1}
            onChange={setExplode}
          />
        </div>
      </section>
      <section className="controls" aria-label="Design">
        <h1>Gabled box</h1>
        {error && <p className="alert" role="alert">{error}</p>}
        <DesignControls spec={spec} dispatch={dispatch} />
        <ExportButton spec={spec} model={error ? null : model} checks={checks} />
      </section>
    </div>
  );
}
