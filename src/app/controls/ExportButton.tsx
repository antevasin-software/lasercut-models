import { exportSvg } from '../../core/export/svg.ts';
import type { DesignSpec, Model } from '../../core/types.ts';
import type { Checks } from '../warnings/useChecks.ts';
import { cautionsIn, errorsIn, plural } from '../warnings/useChecks.ts';

interface Props {
  spec: DesignSpec;
  model: Model | null;
  checks: Checks;
}

/**
 * Downloads the cut file. Blocked while any error stands, or while the checks
 * have not caught up with the latest change. For now this is the prototype's
 * single-area SVG; build step 4 replaces it with sheets sized to the laser bed.
 */
export function ExportButton({ spec, model, checks }: Props) {
  const errors = errorsIn(checks.warnings).length;
  const cautions = cautionsIn(checks.warnings).length;
  let blocked: string | null = null;
  if (!model) blocked = 'There is no design to export.';
  else if (!checks.current) blocked = 'Checking the design…';
  else if (errors > 0) blocked = `Fix ${plural(errors, 'problem')} before exporting. The list is over the model.`;

  const download = () => {
    if (!model || blocked) return;
    const blob = new Blob([exportSvg(model, spec.sheet)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gabled-box-${spec.bodies[0].width}mm.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="export">
      <button type="button" className="primary" disabled={blocked !== null} onClick={download} aria-describedby="export-why">
        Download cut file (SVG)
      </button>
      <p id="export-why" className={blocked ? 'why blocked' : 'why'}>
        {blocked ?? (cautions > 0 ? `Read the ${plural(cautions, 'caution')} before cutting.` : 'All checks passed.')}
      </p>
    </div>
  );
}
