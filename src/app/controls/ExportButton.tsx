import type { Model } from '../../core/types.ts';
import type { Checks } from '../warnings/useChecks.ts';
import { cautionsIn, errorsIn, plural } from '../warnings/useChecks.ts';

/** Why the design cannot be exported yet, or null if it can. */
export function exportBlocked(model: Model | null, checks: Checks): string | null {
  const errors = errorsIn(checks.warnings).length;
  if (!model) return 'There is no design to export.';
  if (!checks.current) return 'Checking the design…';
  if (errors > 0) return `Fix ${plural(errors, 'problem')} before exporting. The list is over the model.`;
  return null;
}

interface Props {
  model: Model | null;
  checks: Checks;
  onExport(): void;
}

/** Opens the export screen. Blocked while any error stands, or while the checks are behind. */
export function ExportButton({ model, checks, onExport }: Props) {
  const blocked = exportBlocked(model, checks);
  const cautions = cautionsIn(checks.warnings).length;
  return (
    <div className="export">
      <button type="button" className="primary" disabled={blocked !== null} onClick={onExport} aria-describedby="export-why">
        Export cut files…
      </button>
      <p id="export-why" className={blocked ? 'why blocked' : 'why'}>
        {blocked ?? (cautions > 0 ? `Read the ${plural(cautions, 'caution')} before cutting.` : 'All checks passed.')}
      </p>
    </div>
  );
}
