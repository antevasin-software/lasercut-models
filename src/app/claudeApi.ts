// Calls to the server's Claude routes, with the site's passcode when it has one.
// The passcode is kept in this browser once it has worked, so it is asked for once.
const KEY = 'lasercut.passcode';
const HEADER = 'X-Passcode';

/** The server wants the passcode: none was given, or it was wrong. */
export class NeedsPasscode extends Error {}

export function savedPasscode(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePasscode(code: string): void {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // storage blocked: it is asked for again next time
  }
}

/**
 * POSTs JSON to a Claude route and returns the reply. Throws NeedsPasscode when the
 * server asks for the passcode, or an Error in plain words for anything else.
 */
export async function askServer<T>(path: string, body: unknown, unreachable: string): Promise<T> {
  const code = savedPasscode();
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(code ? { [HEADER]: encodeURIComponent(code) } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(unreachable);
  }
  const json = await res.json().catch(() => ({})) as T & { error?: string; passcode?: boolean };
  if (res.status === 401 && json.passcode) {
    savePasscode('');
    throw new NeedsPasscode(json.error ?? 'Claude needs the passcode for this site.');
  }
  if (!res.ok) throw new Error(json.error ?? `Claude did not answer (${res.status}).`);
  return json;
}
