import { useMemo, useState, type Dispatch } from 'react';
import type { DesignSpec } from '../../core/types.ts';
import { DesignControls } from '../controls/DesignControls.tsx';
import { ExportButton } from '../controls/ExportButton.tsx';
import { Slider } from '../controls/Slider.tsx';
import type { DesignAction } from '../state.ts';
import type { Built } from '../useModel.ts';
import { View3D } from '../view3d/View3D.tsx';
import type { Checks } from '../warnings/useChecks.ts';
import { tintsFor } from '../warnings/useChecks.ts';
import { WarningsBadge } from '../warnings/WarningsBadge.tsx';

const MAX_EXPLODE = 80;   // mm

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
  built: Built;
  checks: Checks;
  onExport(): void;
}

export function DesignScreen({ spec, dispatch, built, checks, onExport }: Props) {
  const [explode, setExplode] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const tints = useMemo(() => tintsFor(checks.warnings), [checks.warnings]);

  return (
    <div className="design-screen">
      <section className="view" aria-label="3D model">
        {built.shown && <View3D model={built.shown} thickness={spec.material.thickness} explode={explode} tints={tints} />}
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
        {built.error && <p className="alert" role="alert">{built.error}</p>}
        <DesignControls spec={spec} dispatch={dispatch} />
        <ExportButton model={built.current} checks={checks} onExport={onExport} />
      </section>
    </div>
  );
}
