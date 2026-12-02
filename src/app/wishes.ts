// Changes people asked for that the template cannot make yet, kept in this
// browser. They show what to build next: a part (plinth, perch) or a template.

export interface Wish { request: string; why: string; at: string }

const KEY = 'lasercut.wishes';
const MAX = 50;

export function loadWishes(): Wish[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw)
      ? raw.filter((w): w is Wish => typeof w?.request === 'string' && typeof w?.why === 'string' && typeof w?.at === 'string')
      : [];
  } catch {
    return [];
  }
}

export function saveWishes(wishes: Wish[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(wishes.slice(-MAX)));
  } catch {
    // storage full or blocked: the list just isn't kept
  }
}
