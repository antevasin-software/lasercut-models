import { useMemo, type Dispatch } from 'react';
import { exportPdf } from '../../core/export/pdf.ts';
import { planExport } from '../../core/export/plan.ts';
import { exportSheetSvg } from '../../core/export/svg.ts';
import { HOOK } from '../../core/joints/hook.ts';
import type { DesignSpec } from '../../core/types.ts';
import { exportBlocked } from '../controls/ExportButton.tsx';
import { NumberField } from '../controls/NumberField.tsx';
import { saveFile } from '../download.ts';
import type { DesignAction } from '../state.ts';
import type { Built } from '../useModel.ts';
import type { Checks } from '../warnings/useChecks.ts';
import { cautionsIn, plural } from '../warnings/useChecks.ts';

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
  built: Built;
  checks: Checks;
  stroke: number;
  setStroke(mm: number): void;
  onBack(): void;
  onInstructions(): void;
}

export function ExportScreen({ spec, dispatch, built, checks, stroke, setStroke, onBack, onInstructions }: Props) {
  const model = built.current;
  const t = spec.material.thickness;
  const plan = useMemo(() => (model ? planExport(model, spec.sheet, t) : null), [model, spec.sheet, t]);
  const designBlocked = exportBlocked(model, checks);
  const problems = [...(designBlocked ? [designBlocked] : []), ...(plan?.problems ?? [])];
  const blocked = problems.length > 0 || !plan || plan.sheets.length === 0;
  const cautions = cautionsIn(checks.warnings);
  const name = `gabled-box-${spec.bodies[0].width}mm`;

  // Previews are drawn small, so their lines are thickened to stay visible. The files use the set width.
  const previews = useMemo(
    () => (plan?.sheets ?? []).map((s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      exportSheetSvg(s, { strokeWidth: Math.max(stroke, s.width / 350) }))}`),
    [plan, stroke],
  );

  const svgName = (i: number) => (i === 0 ? `${name}-test-piece.svg` : `${name}-sheet-${i}.svg`);

  return (
    <div className="export-screen">
      <header>
        <button type="button" className="back" onClick={onBack}>← Back to the design</button>
        <h1>Export cut files</h1>
      </header>

      <section className="settings" aria-label="Laser">
        <NumberField label="Bed width" unit="mm" value={spec.sheet.width} min={50} max={3000} step={1}
          onChange={(width) => dispatch({ type: 'bed', width })} />
        <NumberField label="Bed height" unit="mm" value={spec.sheet.height} min={50} max={3000} step={1}
          onChange={(height) => dispatch({ type: 'bed', height })} />
        <NumberField label="Line width" unit="mm" value={stroke} min={0.001} max={1} step={0.01} onChange={setStroke} />
        <p className="note">
          Use your laser's real bed size. Parts keep {spec.sheet.gap} mm from the edges and from each other.
          Red lines are cuts; blue text is part names, to engrave lightly or switch off.
        </p>
      </section>

      {problems.length > 0 && (
        <ul className="problems" role="alert">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
      {cautions.length > 0 && !designBlocked && (
        <ul className="cautions">
          {cautions.map((w) => <li key={w.message}>{w.message}</li>)}
        </ul>
      )}

      <section className="downloads" aria-label="Download">
        <button type="button" className="primary" disabled={blocked}
          onClick={() => plan && saveFile(`${name}.pdf`, exportPdf(plan.sheets, { strokeWidth: stroke, title: name }), 'application/pdf')}>
          Download PDF ({plan ? plural(plan.sheets.length, 'page') : 'no pages'})
        </button>
        <button type="button" className="secondary" disabled={blocked} onClick={onInstructions}>
          Assembly instructions
        </button>
        <p className="note">One page per sheet, each page the size of the bed, at 1:1. Print or import at 100%, never "fit to page".</p>
      </section>

      {plan && (
        <section className="sheets" aria-label="Sheets">
          {plan.sheets.map((s, i) => (
            <figure key={i} className={i === 0 ? 'sheet test' : 'sheet'}>
              <img src={previews[i]} alt={`${s.title}: ${s.placed.map((p) => p.part.name).join(', ')}`}
                style={{ aspectRatio: `${s.width} / ${s.height}` }} />
              <figcaption>
                <div>
                  <strong>{s.title}</strong>
                  <span>{s.placed.map((p) => p.part.name).join(', ')}</span>
                  {i === 0 && (
                    <span className="test-help">
                      Push the hook through the slot and slide it {HOOK.ovWall} mm along. It should go in without
                      forcing and not rattle. If it does not, measure your sheet and change its thickness in the design.
                    </span>
                  )}
                </div>
                <button type="button" disabled={blocked}
                  onClick={() => saveFile(svgName(i), exportSheetSvg(s, { strokeWidth: stroke }), 'image/svg+xml')}>
                  SVG
                </button>
              </figcaption>
            </figure>
          ))}
        </section>
      )}
    </div>
  );
}
