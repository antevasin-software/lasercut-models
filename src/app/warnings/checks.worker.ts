// Runs the checks off the main thread. They take a few hundred milliseconds
// (mostly the roof-fit sampling), which would stall the sliders if run inline.
import { checkSpec } from '../../core/checks/index.ts';
import type { DesignSpec, Warning } from '../../core/types.ts';

export interface CheckRequest { id: number; spec: DesignSpec }
export interface CheckResponse { id: number; warnings: Warning[] }

const post = (self as unknown as { postMessage(message: CheckResponse): void }).postMessage.bind(self);

self.addEventListener('message', (e: MessageEvent<CheckRequest>) => {
  const { id, spec } = e.data;
  post({ id, warnings: checkSpec(spec) });
});
