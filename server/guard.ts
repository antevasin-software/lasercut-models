// Keeps the Claude routes from running up the API bill on a public site: a
// passcode, a limit per visitor per hour, and a limit for the whole site per day.
// Design in docs/deploy.md. The limits live in memory, so they reset when the
// server restarts; the daily limit is the backstop, and the API key's own
// spending limit in the Anthropic console is the last line.
import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface GuardSettings {
  passcode?: string;     // CLAUDE_PASSCODE; when unset, no passcode is asked for
  required: boolean;     // true on the production server: with no passcode set, Claude is off
  perHour: number;       // Claude requests per visitor per hour
  perDay: number;        // Claude requests for the whole site per 24 hours
}

export const DEFAULT_LIMITS = { perHour: 10, perDay: 100 } as const;
export const MAX_WRONG = 10;   // wrong passcodes per visitor per hour before they are turned away

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type Refusal = { status: number; json: { error: string; passcode?: true } };

/** The settings from the environment, with the default limits. */
export function guardSettings(env: Record<string, string | undefined>, required: boolean): GuardSettings {
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
  return {
    passcode: env.CLAUDE_PASSCODE || undefined,
    required,
    perHour: num(env.CLAUDE_LIMIT_PER_HOUR, DEFAULT_LIMITS.perHour),
    perDay: num(env.CLAUDE_LIMIT_PER_DAY, DEFAULT_LIMITS.perDay),
  };
}

const digest = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** Checks one request: null to let it through (and count it), or why not. */
export function makeGuard(s: GuardSettings, now: () => number = Date.now) {
  const asked = new Map<string, number[]>();   // per visitor: times of requests let through
  const wrong = new Map<string, number[]>();   // per visitor: times of wrong passcodes
  const site: number[] = [];
  let calls = 0;

  const recent = (list: number[], window: number) => {
    const t = now();
    while (list.length > 0 && list[0] <= t - window) list.shift();
    return list;
  };
  const listFor = (map: Map<string, number[]>, visitor: string) => {
    let list = map.get(visitor);
    if (!list) map.set(visitor, (list = []));
    return recent(list, HOUR);
  };
  const minutesUntil = (first: number, window: number) => Math.max(1, Math.ceil((first + window - now()) / 60000));
  const tidy = () => {   // forget visitors with nothing in the last hour, now and then
    for (const map of [asked, wrong]) for (const [k, list] of map) if (recent(list, HOUR).length === 0) map.delete(k);
  };

  return (visitor: string, given: string | undefined): Refusal | null => {
    if (++calls % 200 === 0) tidy();
    if (!s.passcode && s.required) {
      return { status: 503, json: { error: 'Claude is turned off on this site: the server needs a passcode set (CLAUDE_PASSCODE) before it will use Claude.' } };
    }
    if (s.passcode) {
      const misses = listFor(wrong, visitor);
      if (misses.length >= MAX_WRONG) {
        return { status: 429, json: { error: `Too many wrong passcodes. Try again in ${minutesUntil(misses[0], HOUR)} minutes.` } };
      }
      if (!given) return { status: 401, json: { error: 'Claude needs the passcode for this site.', passcode: true } };
      if (!same(given, s.passcode)) {
        misses.push(now());
        return { status: 401, json: { error: 'That passcode is not right.', passcode: true } };
      }
    }
    const mine = listFor(asked, visitor);
    if (mine.length >= s.perHour) {
      return { status: 429, json: { error: `You have asked Claude ${s.perHour} times in the last hour, the most allowed. Try again in ${minutesUntil(mine[0], HOUR)} minutes.` } };
    }
    recent(site, DAY);
    if (site.length >= s.perDay) {
      return { status: 429, json: { error: `Claude has been asked ${s.perDay} times on this site in the last 24 hours, the most allowed. Try again in ${minutesUntil(site[0], DAY)} minutes.` } };
    }
    mine.push(now());
    site.push(now());
    return null;
  };
}

export type Guard = ReturnType<typeof makeGuard>;

export const PASSCODE_HEADER = 'x-passcode';

/** Headers carry plain ASCII, so the app sends the passcode URI-encoded. */
function decodePasscode(v: string): string {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/**
 * Who is asking. Behind a proxy (Railway, say) the socket is the proxy, so the
 * address comes from the proxy's headers: X-Real-IP, or the last X-Forwarded-For
 * entry, which the proxy added (earlier entries come from the client and can be made up).
 */
export function visitorOf(req: IncomingMessage, behindProxy: boolean): string {
  if (behindProxy) {
    const real = req.headers['x-real-ip'];
    if (typeof real === 'string' && real) return real.trim();
    const fwd = req.headers['x-forwarded-for'];
    const list = (Array.isArray(fwd) ? fwd.join(',') : fwd ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    if (list.length > 0) return list[list.length - 1];
  }
  return req.socket.remoteAddress ?? 'unknown';
}

/** Wraps a route so the guard runs first, before the body is read. */
export function guarded(guard: Guard, behindProxy: boolean, route: (req: IncomingMessage, res: ServerResponse) => void) {
  return (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === 'POST') {
      const given = req.headers[PASSCODE_HEADER];
      const refusal = guard(visitorOf(req, behindProxy), typeof given === 'string' ? decodePasscode(given) : undefined);
      if (refusal) {
        res.statusCode = refusal.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(refusal.json));
        req.resume();   // drain the body we are not going to read
        return;
      }
    }
    route(req, res);
  };
}
