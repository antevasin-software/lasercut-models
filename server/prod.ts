// The production server: serves the built app from dist/ and the two Claude
// routes, behind the passcode and limits in guard.ts. `npm run build`, then
// `npm start`. Plain Node, run as TypeScript (Node strips the types), so the
// routes are the same code the dev server uses. Design in docs/deploy.md.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { guarded, guardSettings, makeGuard, type GuardSettings } from './guard.ts';
import { claudeFromKey, handleChangeRequest, handleSketchRequest, jsonRoute } from './sketchRoute.ts';
import type { CreateMessage } from './claude.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

export interface AppOptions {
  distDir: string;
  create: CreateMessage | null;   // the Claude call, or null with no API key
  guard: GuardSettings;
  behindProxy: boolean;           // trust X-Real-IP / X-Forwarded-For for who is asking
}

/** The server, not yet listening. */
export function createApp(o: AppOptions): Server {
  const dist = resolve(o.distDir);
  const guard = makeGuard(o.guard);
  const routes: Record<string, (req: IncomingMessage, res: ServerResponse) => void> = {
    '/api/read-sketch': guarded(guard, o.behindProxy, jsonRoute((body) => handleSketchRequest(body, o.create))),
    '/api/describe-change': guarded(guard, o.behindProxy, jsonRoute((body) => handleChangeRequest(body, o.create))),
  };

  const sendFile = async (res: ServerResponse, file: string, head: boolean, cache: string) => {
    res.statusCode = 200;
    res.setHeader('Content-Type', TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream');
    res.setHeader('Content-Length', (await stat(file)).size);
    res.setHeader('Cache-Control', cache);
    if (head) return void res.end();
    createReadStream(file).pipe(res);
  };

  const isFile = async (path: string) => {
    try {
      return (await stat(path)).isFile();
    } catch {
      return false;
    }
  };

  return createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const url = new URL(req.url ?? '/', 'http://localhost');
    const route = routes[url.pathname];
    if (route) return route(req, res);
    const notFound = () => {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Not found');
    };
    if (url.pathname.startsWith('/api/')) return notFound();
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET, HEAD');
      return void res.end();
    }
    const head = req.method === 'HEAD';
    let path: string;
    try {
      path = normalize(join(dist, decodeURIComponent(url.pathname)));
    } catch {
      return notFound();
    }
    if (path !== dist && !path.startsWith(dist + sep)) return notFound();   // no way out of dist/
    void (async () => {
      if (await isFile(path)) {
        // Vite names built assets by their content, so they can be kept for good.
        const cache = path.startsWith(join(dist, 'assets') + sep) ? 'public, max-age=31536000, immutable' : 'no-cache';
        return sendFile(res, path, head, cache);
      }
      // The app is one page (designs live in the # part of the address): anything else without a file extension gets it.
      if (extname(url.pathname) === '') return sendFile(res, join(dist, 'index.html'), head, 'no-cache');
      notFound();
    })().catch(() => {
      if (!res.headersSent) { res.statusCode = 500; res.end(); }
    });
  });
}

// Run directly (npm start): listen on PORT, as Railway and similar hosts set it.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const env = process.env;
  const port = Number(env.PORT) || 8080;
  const settings = guardSettings(env, true);
  const server = createApp({
    distDir: resolve(import.meta.dirname, '..', 'dist'),
    create: claudeFromKey(env.ANTHROPIC_API_KEY),
    guard: settings,
    behindProxy: env.BEHIND_PROXY !== 'false',
  });
  server.listen(port, '0.0.0.0', () => {
    const claude = !env.ANTHROPIC_API_KEY ? 'off (no ANTHROPIC_API_KEY)'
      : !settings.passcode ? 'off (no CLAUDE_PASSCODE)'
      : `on, ${settings.perHour} requests per visitor per hour, ${settings.perDay} per day for the site`;
    console.log(`Serving on port ${port}. Claude: ${claude}.`);
  });
}
