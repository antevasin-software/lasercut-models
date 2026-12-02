// The design in progress, remembered in this browser so closing the page loses
// nothing. Stored as a design file (docs/save-and-share.md), so it is opened
// through the same path as any other.
import type { DesignSpec } from '../core/types.ts';
import { designFileText, openDesignText } from './designFile.ts';

const KEY = 'lasercut.design';

export function rememberDesign(spec: DesignSpec): void {
  try {
    localStorage.setItem(KEY, designFileText(spec));
  } catch {
    // private mode or storage full: the design just is not remembered
  }
}

/** The remembered design, or null if there is none or it cannot be opened. */
export function recallDesign(current: DesignSpec): DesignSpec | null {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return null;
    const opened = openDesignText(text, current);
    return 'error' in opened ? null : opened.spec;
  } catch {
    return null;
  }
}
