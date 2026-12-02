// The /api routes. The handle* functions are plain (body in, status and JSON
// out) so any host can run them; jsonRoute adapts one to Node's http, which is
// what the Vite dev server and the production server (prod.ts) use.
import type { IncomingMessage, ServerResponse } from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { checkChangeRequest, type ChangeReply, type ChangeRequest } from '../src/core/designChange.ts';
import type { SketchReading } from '../src/core/sketchReading.ts';
import { ClaudeError, type CreateMessage } from './claude.ts';
import { describeChange } from './describeChange.ts';
import { IMAGE_TYPES, readSketch, type ImageType } from './readSketch.ts';

export const MAX_BODY = 8 * 1024 * 1024;   // bytes of JSON: a 1568 px JPEG is well under this

export type RouteResponse<T> = { status: 200; json: T } | { status: number; json: { error: string } };

const NO_KEY = { status: 503, json: { error: 'Claude is not set up: the server needs ANTHROPIC_API_KEY (in .env.local when running it yourself, then restart it).' } };

async function answer<T>(work: () => Promise<T>): Promise<RouteResponse<T>> {
  try {
    return { status: 200, json: await work() };
  } catch (e) {
    const err = e instanceof ClaudeError ? e : new ClaudeError(String(e), 500);
    return { status: err.status, json: { error: err.message } };
  }
}

export async function handleSketchRequest(body: unknown, create: CreateMessage | null): Promise<RouteResponse<{ reading: SketchReading }>> {
  if (!create) return NO_KEY;
  const b = body as { mediaType?: unknown; data?: unknown } | null;
  if (!b || typeof b.data !== 'string' || b.data.length === 0 || !IMAGE_TYPES.includes(b.mediaType as ImageType)) {
    return { status: 400, json: { error: 'Send an image: JPEG, PNG, WebP or GIF.' } };
  }
  return answer(async () => ({ reading: await readSketch(create, { mediaType: b.mediaType as ImageType, data: b.data as string }) }));
}

export async function handleChangeRequest(body: unknown, create: CreateMessage | null): Promise<RouteResponse<{ reply: ChangeReply }>> {
  if (!create) return NO_KEY;
  const problem = checkChangeRequest(body);
  if (problem) return { status: 400, json: { error: problem } };
  return answer(async () => ({ reply: await describeChange(create, body as ChangeRequest) }));
}

/** Builds the SDK call from a key, or null when there is no key. */
export function claudeFromKey(apiKey: string | undefined): CreateMessage | null {
  if (!apiKey) return null;
  const client = new Anthropic({ apiKey });
  return (body) => client.beta.messages.create(body);
}

/** Node http middleware for a POST route taking and returning JSON. */
export function jsonRoute(handle: (body: unknown) => Promise<{ status: number; json: unknown }>) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const send = (status: number, json: unknown) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(json));
    };
    if (req.method !== 'POST') return send(405, { error: 'Use POST.' });
    const chunks: Buffer[] = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) tooBig = true;
      else chunks.push(c);
    });
    req.on('end', () => {
      if (tooBig) return send(413, { error: 'The request is too large. Use a smaller image.' });
      let body: unknown;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return send(400, { error: 'The request is not valid JSON.' });
      }
      handle(body).then((r) => send(r.status, r.json), (e) => send(500, { error: String(e) }));
    });
  };
}
