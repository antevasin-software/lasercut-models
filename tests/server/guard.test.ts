// The passcode and limits in front of the Claude routes.
import { describe, expect, it } from 'vitest';
import { guardSettings, makeGuard, MAX_WRONG, type GuardSettings } from '../../server/guard.ts';

const HOUR = 60 * 60 * 1000;

function clocked(s: Partial<GuardSettings>) {
  let t = 1_000_000;
  const guard = makeGuard({ passcode: 'swift', required: true, perHour: 3, perDay: 5, ...s }, () => t);
  return { guard, later: (ms: number) => { t += ms; } };
}

describe('passcode', () => {
  it('asks for it, refuses a wrong one, and lets the right one through', () => {
    const { guard } = clocked({});
    expect(guard('a', undefined)).toMatchObject({ status: 401, json: { passcode: true, error: 'Claude needs the passcode for this site.' } });
    expect(guard('a', 'sparrow')).toMatchObject({ status: 401, json: { passcode: true, error: 'That passcode is not right.' } });
    expect(guard('a', 'swift')).toBeNull();
  });

  it('turns a visitor away for an hour after too many wrong ones', () => {
    const { guard, later } = clocked({});
    for (let i = 0; i < MAX_WRONG; i++) guard('a', 'guess' + i);
    expect(guard('a', 'swift')).toMatchObject({ status: 429, json: { error: 'Too many wrong passcodes. Try again in 60 minutes.' } });
    expect(guard('b', 'swift')).toBeNull();   // others are not affected
    later(HOUR);
    expect(guard('a', 'swift')).toBeNull();
  });

  it('on the production server, no passcode set means Claude is off', () => {
    const { guard } = clocked({ passcode: undefined });
    expect(guard('a', undefined)).toMatchObject({ status: 503 });
  });

  it('on the dev server, no passcode set means none is asked for', () => {
    const { guard } = clocked({ passcode: undefined, required: false });
    expect(guard('a', undefined)).toBeNull();
  });
});

describe('limits', () => {
  it('per visitor per hour', () => {
    const { guard, later } = clocked({});
    for (let i = 0; i < 3; i++) expect(guard('a', 'swift')).toBeNull();
    expect(guard('a', 'swift')).toMatchObject({ status: 429, json: { error: 'You have asked Claude 3 times in the last hour, the most allowed. Try again in 60 minutes.' } });
    later(HOUR / 2);
    expect(guard('a', 'swift')?.json.error).toMatch(/Try again in 30 minutes/);
    later(HOUR / 2);
    expect(guard('a', 'swift')).toBeNull();
  });

  it('for the whole site per day', () => {
    const { guard, later } = clocked({});
    for (const v of ['a', 'a', 'a', 'b', 'b']) expect(guard(v, 'swift')).toBeNull();
    expect(guard('c', 'swift')).toMatchObject({ status: 429 });
    expect(guard('c', 'swift')?.json.error).toMatch(/^Claude has been asked 5 times on this site in the last 24 hours/);
    later(24 * HOUR);
    expect(guard('c', 'swift')).toBeNull();
  });

  it('wrong passcodes do not use up the limits', () => {
    const { guard } = clocked({});
    for (let i = 0; i < 5; i++) guard('a', 'nope');
    for (let i = 0; i < 3; i++) expect(guard('a', 'swift')).toBeNull();
  });
});

describe('settings from the environment', () => {
  it('reads the passcode and limits, with defaults', () => {
    expect(guardSettings({}, true)).toEqual({ passcode: undefined, required: true, perHour: 10, perDay: 100 });
    expect(guardSettings({ CLAUDE_PASSCODE: 'x', CLAUDE_LIMIT_PER_HOUR: '4', CLAUDE_LIMIT_PER_DAY: 'lots' }, false))
      .toEqual({ passcode: 'x', required: false, perHour: 4, perDay: 100 });
  });
});
