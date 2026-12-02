import { useId } from 'react';
import type { Checks } from './useChecks.ts';
import { cautionsIn, errorsIn, plural } from './useChecks.ts';

interface Props {
  checks: Checks;
  open: boolean;
  onToggle(): void;
}

/** A count of problems over the 3D view, which opens to the full list. */
export function WarningsBadge({ checks, open, onToggle }: Props) {
  const listId = useId();
  const errors = errorsIn(checks.warnings);
  const cautions = cautionsIn(checks.warnings);
  const total = checks.warnings.length;

  let label: string;
  let tone: 'checking' | 'ok' | 'caution' | 'error';
  if (!checks.current) {
    label = 'Checking…';
    tone = 'checking';
  } else if (total === 0) {
    label = 'No problems found';
    tone = 'ok';
  } else {
    label = [errors.length && plural(errors.length, 'problem'), cautions.length && plural(cautions.length, 'caution')]
      .filter(Boolean).join(', ');
    tone = errors.length ? 'error' : 'caution';
  }

  return (
    <div className="warnings">
      <button
        type="button"
        className={`badge ${tone}`}
        aria-expanded={open}
        aria-controls={listId}
        disabled={total === 0}
        onClick={onToggle}
      >
        <span className="dot" aria-hidden="true" />
        {label}
      </button>
      {open && total > 0 && (
        <ul id={listId} className={checks.current ? 'warning-list' : 'warning-list stale'}>
          {checks.warnings.map((w, i) => (
            <li key={i} className={`sev-${w.severity}`}>
              <strong>{w.severity === 'error' ? 'Problem' : 'Caution'}</strong> {w.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
