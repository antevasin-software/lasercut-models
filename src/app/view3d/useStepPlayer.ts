import { useCallback, useEffect, useRef, useState } from 'react';

const DURATION = 1400;   // ms for one step's move

/**
 * Which step is shown and how far through its move. Going to a step plays its
 * move from the start; replay plays it again. Only animates while active.
 * Respects reduced motion.
 */
export function useStepPlayer(count: number, active: boolean) {
  const [step, setStep] = useState(0);
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);        // bumping this restarts the animation
  const frame = useRef(0);

  // If the design changes and has fewer steps, stay in range.
  useEffect(() => {
    if (step > count - 1) setStep(Math.max(0, count - 1));
  }, [count, step]);

  useEffect(() => {
    if (!active) return;
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { setT(1); return; }
    setT(0);
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      setT(p);
      if (p < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [step, run, active]);

  const go = useCallback((k: number) => {
    setStep(Math.min(count - 1, Math.max(0, k)));
    setRun((r) => r + 1);
  }, [count]);

  return {
    step,
    t,
    next: () => go(step + 1),
    back: () => go(step - 1),
    replay: () => setRun((r) => r + 1),
    restart: () => go(0),
  };
}
