import { useCallback, useEffect, useRef, useState } from 'react';
import type { DesignSpec, Warning } from '../../core/types.ts';
import type { CheckRequest, CheckResponse } from './checks.worker.ts';

export interface Checks {
  /** Warnings from the latest finished check. May be for an older spec: see current. */
  warnings: Warning[];
  /** True when the warnings are for the spec on screen now. */
  current: boolean;
}

/**
 * Checks the spec in a worker. One check runs at a time; while it runs, only the
 * newest spec waits, so dragging a slider checks the latest position rather than
 * queueing every step.
 */
export function useChecks(spec: DesignSpec): Checks {
  const [done, setDone] = useState<{ spec: DesignSpec; warnings: Warning[] } | null>(null);
  const worker = useRef<Worker | null>(null);
  const inFlight = useRef<{ id: number; spec: DesignSpec } | null>(null);
  const waiting = useRef<DesignSpec | null>(null);
  const nextId = useRef(0);

  const send = useCallback((s: DesignSpec) => {
    const id = ++nextId.current;
    inFlight.current = { id, spec: s };
    worker.current?.postMessage({ id, spec: s } satisfies CheckRequest);
  }, []);

  useEffect(() => {
    const w = new Worker(new URL('./checks.worker.ts', import.meta.url), { type: 'module' });
    worker.current = w;
    const finish = (warnings: Warning[]) => {
      const f = inFlight.current;
      if (!f) return;
      inFlight.current = null;
      setDone({ spec: f.spec, warnings });
      const next = waiting.current;
      waiting.current = null;
      if (next && next !== f.spec) send(next);
    };
    w.onmessage = (e: MessageEvent<CheckResponse>) => {
      if (e.data.id === inFlight.current?.id) finish(e.data.warnings);
    };
    w.onerror = (e) => {
      e.preventDefault();
      finish([{ severity: 'error', message: `The checks could not run: ${e.message || 'the checker failed to start'}.`, panels: [] }]);
    };
    return () => {
      w.terminate();
      worker.current = null;
      inFlight.current = null;
      waiting.current = null;
    };
  }, [send]);

  useEffect(() => {
    if (!worker.current) return;
    if (inFlight.current) waiting.current = spec;
    else send(spec);
  }, [spec, send]);

  return { warnings: done?.warnings ?? [], current: done?.spec === spec };
}

export const errorsIn = (w: Warning[]) => w.filter((x) => x.severity === 'error');
export const cautionsIn = (w: Warning[]) => w.filter((x) => x.severity === 'caution');

/** Panel id to the worst severity naming it, for tinting the 3D view. */
export function tintsFor(warnings: Warning[]): Map<string, Warning['severity']> {
  const tints = new Map<string, Warning['severity']>();
  for (const w of warnings) {
    for (const id of w.panels) if (tints.get(id) !== 'error') tints.set(id, w.severity);
  }
  return tints;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
