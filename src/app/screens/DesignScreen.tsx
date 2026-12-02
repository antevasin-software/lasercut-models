import { useMemo, useState, type Dispatch } from 'react';
import type { DesignSpec } from '../../core/types.ts';
import { GABLED_BOX_INFO } from '../../core/templates/info.ts';
import { DescribeChange } from '../controls/DescribeChange.tsx';
import { DesignControls } from '../controls/DesignControls.tsx';
import { ExportButton } from '../controls/ExportButton.tsx';
import { SaveShare, type Notice } from '../controls/SaveShare.tsx';
import { Slider } from '../controls/Slider.tsx';
import { TemplateCard } from '../controls/TemplateCard.tsx';
import type { DesignAction } from '../state.ts';
import type { Built } from '../useModel.ts';
import { pulledApartScene, stepScene, type Scene } from '../view3d/poses.ts';
import { useStepPlayer } from '../view3d/useStepPlayer.ts';
import { View3D } from '../view3d/View3D.tsx';
import type { Checks } from '../warnings/useChecks.ts';
import { tintsFor } from '../warnings/useChecks.ts';
import { WarningsBadge } from '../warnings/WarningsBadge.tsx';

const MAX_EXPLODE = 80;   // mm

type Mode = 'assembled' | 'apart' | 'steps';
const MODES: { mode: Mode; label: string }[] = [
  { mode: 'assembled', label: 'Assembled' },
  { mode: 'apart', label: 'Pull apart' },
  { mode: 'steps', label: 'Steps' },
];

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
  built: Built;
  checks: Checks;
  onExport(): void;
  onSketch(): void;
  notice: Notice | null;
  setNotice(n: Notice | null): void;
}

export function DesignScreen({ spec, dispatch, built, checks, onExport, onSketch, notice, setNotice }: Props) {
  const [mode, setMode] = useState<Mode>('assembled');
  const [explode, setExplode] = useState(40);
  const [listOpen, setListOpen] = useState(false);
  const tints = useMemo(() => tintsFor(checks.warnings), [checks.warnings]);
  const model = built.shown;
  const stepCount = model?.steps.length ?? 0;
  const player = useStepPlayer(stepCount, mode === 'steps');
  const t = spec.material.thickness;

  const scene: Scene | null = useMemo(() => {
    if (!model) return null;
    if (mode === 'steps' && stepCount > 0) return stepScene(model, t, Math.min(player.step, stepCount - 1), player.t);
    return pulledApartScene(model, tints, mode === 'apart' ? explode : 0);
  }, [model, mode, stepCount, player.step, player.t, tints, explode, t]);

  const current = model?.steps[Math.min(player.step, stepCount - 1)];

  return (
    <div className="design-screen">
      <section className="view" aria-label="3D model">
        {model && scene && <View3D model={model} thickness={t} poses={scene.poses} reach={scene.reach} arrows={scene.arrows} />}
        {mode !== 'steps' && <WarningsBadge checks={checks} open={listOpen} onToggle={() => setListOpen((o) => !o)} />}
        <div className="view-bar">
          <div className="modes" role="group" aria-label="View">
            {MODES.map((m) => (
              <button key={m.mode} type="button" aria-pressed={mode === m.mode} onClick={() => {
                setMode(m.mode);
                if (m.mode === 'steps') player.restart();
              }}>
                {m.label}
              </button>
            ))}
          </div>
          {mode === 'apart' && (
            <Slider label="Pull apart" shown={`${explode} mm`} value={explode} min={0} max={MAX_EXPLODE} step={1} onChange={setExplode} />
          )}
          {mode === 'steps' && current && (
            <div className="steps">
              <p className="step-text" aria-live="polite">
                <strong>Step {player.step + 1} of {stepCount}</strong> {current.label}
              </p>
              <div className="step-buttons">
                <button type="button" onClick={player.back} disabled={player.step === 0}>Back</button>
                <button type="button" onClick={player.replay}>Replay</button>
                <button type="button" className="next" onClick={player.next} disabled={player.step >= stepCount - 1}>Next</button>
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="controls" aria-label="Design">
        <TemplateCard info={GABLED_BOX_INFO} />
        <button type="button" className="from-sketch" onClick={onSketch}>Start from a sketch or photo…</button>
        {built.error && <p className="alert" role="alert">{built.error}</p>}
        <DescribeChange spec={spec} dispatch={dispatch} />
        <DesignControls spec={spec} dispatch={dispatch} />
        <SaveShare spec={spec} dispatch={dispatch} notice={notice} setNotice={setNotice} />
        <ExportButton model={built.current} checks={checks} onExport={onExport} />
      </section>
    </div>
  );
}
