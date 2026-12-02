import { useMemo, useRef } from 'react';
import { generate } from '../core/templates/gabledBox.ts';
import type { DesignSpec, Model } from '../core/types.ts';

export interface Built {
  /** The model to show: the current spec's, or the last one that could be built. */
  shown: Model | null;
  /** The current spec's model, or null if it cannot be built. Only this may be exported. */
  current: Model | null;
  /** Why the current spec cannot be built. */
  error: string | null;
}

/** Regenerates on every change. If a spec cannot be built, keeps the last model that could, and says why. */
export function useModel(spec: DesignSpec): Built {
  const lastGood = useRef<Model | null>(null);
  return useMemo(() => {
    try {
      const m = generate(spec);
      lastGood.current = m;
      return { shown: m, current: m, error: null };
    } catch (e) {
      return { shown: lastGood.current, current: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [spec]);
}
