// "Describe a change": the user says in words what they want, and Claude answers
// with new values for the design's settings, plus anything the template cannot
// do. Claude never adds geometry: every change goes through a setting, so the
// generator, the checks and the assembly steps still apply. Shared by the server
// (which asks Claude) and the app (which applies the answer).

import type { TemplateInfo } from './templates/info.ts';

/** One setting Claude may change, with its current value. */
export interface SettingInfo {
  key: string;
  label: string;
  unit: string;
  about: string;
  min: number;
  max: number;
  value: number;
}

export interface ChangeRequest {
  request: string;            // the user's words
  template: TemplateInfo;
  settings: SettingInfo[];
}

export interface ChangeReply {
  summary: string;                                          // what was done, in a sentence or two
  changes: { key: string; value: number; reason: string }[];
  notPossible: string;                                      // what could not be done and why; empty if all of it was
}

export const MAX_REQUEST_LENGTH = 1000;

/** The JSON schema for Claude's answer. Setting keys are an enum, so it can only name real settings. */
export function changeReplySchema(keys: string[]) {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['summary', 'changes', 'not_possible'],
    properties: {
      summary: { type: 'string' },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['key', 'value', 'reason'],
          properties: {
            key: { type: 'string', enum: keys },
            value: { type: 'number' },
            reason: { type: 'string' },
          },
        },
      },
      not_possible: { type: 'string' },
    },
  } as const;
}

export class BadChangeReply extends Error {
  constructor(what: string) {
    super(`Claude's answer could not be used: ${what}.`);
    this.name = 'BadChangeReply';
  }
}

/** Checks an answer and converts it; drops nothing silently, throws BadChangeReply instead. */
export function parseChangeReply(raw: unknown, keys: string[]): ChangeReply {
  const r = raw as { summary?: unknown; changes?: unknown; not_possible?: unknown } | null;
  if (!r || typeof r !== 'object') throw new BadChangeReply('it is not an object');
  if (typeof r.summary !== 'string') throw new BadChangeReply('summary is missing');
  if (typeof r.not_possible !== 'string') throw new BadChangeReply('not_possible is missing');
  if (!Array.isArray(r.changes)) throw new BadChangeReply('changes is not a list');
  const changes = r.changes.map((c: unknown, i) => {
    const x = c as { key?: unknown; value?: unknown; reason?: unknown } | null;
    if (!x || typeof x.key !== 'string' || !keys.includes(x.key)) throw new BadChangeReply(`change ${i + 1} names no known setting`);
    if (typeof x.value !== 'number' || !Number.isFinite(x.value)) throw new BadChangeReply(`change ${i + 1} has no number`);
    return { key: x.key, value: x.value, reason: typeof x.reason === 'string' ? x.reason : '' };
  });
  return { summary: r.summary, changes, notPossible: r.not_possible.trim() };
}

/** Validates what the browser sends. Returns an error message, or null if it is fine. */
export function checkChangeRequest(body: unknown): string | null {
  const b = body as Partial<ChangeRequest> | null;
  if (!b || typeof b.request !== 'string' || b.request.trim() === '') return 'Describe the change you want.';
  if (b.request.length > MAX_REQUEST_LENGTH) return `Keep the description under ${MAX_REQUEST_LENGTH} characters.`;
  if (!b.template || typeof b.template.name !== 'string') return 'The request is missing the template.';
  if (!Array.isArray(b.settings) || b.settings.length === 0 || b.settings.length > 50) return 'The request is missing the settings.';
  for (const s of b.settings) {
    if (!s || typeof s.key !== 'string' || typeof s.label !== 'string' || typeof s.unit !== 'string' || typeof s.about !== 'string'
      || ![s.min, s.max, s.value].every((n) => typeof n === 'number' && Number.isFinite(n))) {
      return 'A setting in the request is malformed.';
    }
  }
  return null;
}
