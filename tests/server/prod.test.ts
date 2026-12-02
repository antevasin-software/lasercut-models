// The production server: the built app, and the Claude routes behind the guard.
// Uses a small stand-in dist/ folder and a stand-in for Claude: no real calls.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/prod.ts';
import type { CreateMessage } from '../../server/claude.ts';

let dir: string;
let base: string;
let calls = 0;
const server = { close: () => {} };

const create: CreateMessage = async () => {
  calls++;
  throw new Error('stand-in: not used for a real answer');
};

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'lasercut-dist-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>app</title>');
  writeFileSync(join(dir, 'assets', 'index-abc.js'), 'console.log(1)');
  writeFileSync(join(dir, '..', 'lasercut-secret.txt'), 'secret');
  const app = createApp({ distDir: dir, create, guard: { passcode: 'swift', required: true, perHour: 2, perDay: 50 }, behindProxy: true });
  await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(app.address() as AddressInfo).port}`;
  server.close = () => app.close();
});

afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
  rmSync(join(dir, '..', 'lasercut-secret.txt'), { force: true });
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('the built app', () => {
  it('serves the page, and the page for any address without a file', async () => {
    for (const path of ['/', '/index.html', '/some/where']) {
      const res = await fetch(base + path);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/^text\/html/);
      expect(res.headers.get('cache-control')).toBe('no-cache');
    }
  });

  it('serves the built files, kept for good', async () => {
    const res = await fetch(`${base}/assets/index-abc.js`);
    expect(await res.text()).toBe('console.log(1)');
    expect(res.headers.get('content-type')).toMatch(/^text\/javascript/);
    expect(res.headers.get('cache-control')).toMatch(/immutable/);
  });

  it('gives nothing outside the built folder, and 404 for a missing file', async () => {
    for (const path of ['/../lasercut-secret.txt', '/%2e%2e/lasercut-secret.txt', '/assets/%2e%2e%2f%2e%2e%2flasercut-secret.txt', '/missing.js']) {
      const res = await fetch(base + path);
      expect(res.status, path).toBe(404);
    }
  });
});

describe('the Claude routes', () => {
  it('need the passcode, and never reach Claude without it', async () => {
    const res = await post('/api/describe-change', {});
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Claude needs the passcode for this site.', passcode: true });
    expect((await post('/api/read-sketch', {}, { 'X-Passcode': 'wrong' })).status).toBe(401);
    expect(calls).toBe(0);
  });

  it('with the passcode, check the request; then limit each visitor', async () => {
    const as = (ip: string) => ({ 'X-Passcode': 'swift', 'X-Real-IP': ip });
    const res = await post('/api/read-sketch', { mediaType: 'image/bmp', data: 'x' }, as('1.1.1.1'));
    expect(res.status).toBe(400);   // past the guard, to the route's own checks
    expect((await post('/api/read-sketch', {}, as('1.1.1.1'))).status).toBe(400);
    expect((await post('/api/read-sketch', {}, as('1.1.1.1'))).status).toBe(429);
    expect((await post('/api/read-sketch', {}, as('2.2.2.2'))).status).toBe(400);
    expect(calls).toBe(0);
  });

  it('a passcode with any characters arrives intact', async () => {
    const app = createApp({ distDir: dir, create, guard: { passcode: 'mésange ☂', required: true, perHour: 5, perDay: 5 }, behindProxy: false });
    await new Promise<void>((done) => app.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${(app.address() as AddressInfo).port}/api/read-sketch`;
    const res = await fetch(url, { method: 'POST', headers: { 'X-Passcode': encodeURIComponent('mésange ☂') }, body: '{}' });
    app.close();
    expect(res.status).toBe(400);
  });

  it('other /api addresses are not found', async () => {
    expect((await fetch(`${base}/api/other`)).status).toBe(404);
  });
});
