import { useMemo } from 'react';
import { instructionsFor, instructionsPdf } from '../../core/export/instructions.ts';
import { planExport } from '../../core/export/plan.ts';
import { HOOK } from '../../core/joints/hook.ts';
import type { DesignSpec, Model } from '../../core/types.ts';
import { saveFile } from '../download.ts';

interface Props {
  spec: DesignSpec;
  model: Model;
  onBack(): void;
}

export const instructionsTitle = (spec: DesignSpec) => `Gabled box, ${spec.bodies[0].width} mm wide: how to put it together`;

export function InstructionsScreen({ spec, model, onBack }: Props) {
  const ins = useMemo(() => {
    const plan = planExport(model, spec.sheet, spec.material.thickness);
    return instructionsFor(model, plan, instructionsTitle(spec), HOOK.ovWall);
  }, [model, spec]);

  return (
    <div className="instructions-screen">
      <header className="no-print">
        <button type="button" className="back" onClick={onBack}>← Back to export</button>
        <button type="button" onClick={() => window.print()}>Print</button>
        <button type="button"
          onClick={() => saveFile(`gabled-box-${spec.bodies[0].width}mm-instructions.pdf`, instructionsPdf(ins), 'application/pdf')}>
          Download PDF
        </button>
      </header>
      <article>
        <h1>{ins.title}</h1>
        <ul className="before">{ins.before.map((b) => <li key={b}>{b}</li>)}</ul>

        <h2>Parts</h2>
        <table>
          <thead><tr><th>Part</th><th>Size</th><th>Cut from</th></tr></thead>
          <tbody>
            {ins.parts.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.size}</td><td>{p.sheet}</td></tr>)}
          </tbody>
        </table>

        <h2>Steps</h2>
        <ol className="step-list">{ins.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <p className="note no-print">The Steps view on the design screen shows each of these moves on the model.</p>
      </article>
    </div>
  );
}
