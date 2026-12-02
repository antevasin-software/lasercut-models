// What every Claude call on the server shares: the model, the one SDK call the
// features need (so tests can stand in for Claude), and turning failures into
// plain words. Server only: the API key must never reach the browser.
import Anthropic from '@anthropic-ai/sdk';

export const MODEL = 'claude-opus-5-5';

/** The one SDK call the features use. */
export type CreateMessage = (
  body: Anthropic.Beta.Messages.MessageCreateParamsNonStreaming,
) => Promise<Anthropic.Beta.Messages.BetaMessage>;

/** Something the user should be told, in plain words, with the HTTP status to send. */
export class ClaudeError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ClaudeError';
    this.status = status;
  }
}

/** Settings shared by every request: refusal fallbacks on, structured output in the given schema. */
export function baseRequest(schema: Record<string, unknown>) {
  return {
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,   // a declined request is re-run on Anthropic's recommended fallback model
    output_config: { effort: 'medium' as const, format: { type: 'json_schema' as const, schema } },
  };
}

/** Sends the request and returns the reply's text, or throws ClaudeError. */
export async function askForText(create: CreateMessage, body: Anthropic.Beta.Messages.MessageCreateParamsNonStreaming): Promise<string> {
  let reply: Anthropic.Beta.Messages.BetaMessage;
  try {
    reply = await create(body);
  } catch (e) {
    throw fromApiError(e);
  }
  if (reply.stop_reason === 'refusal') {
    throw new ClaudeError('Claude would not answer this. Try putting it a different way.', 422);
  }
  if (reply.stop_reason === 'max_tokens') {
    throw new ClaudeError('Claude ran out of room before finishing. Try again.', 502);
  }
  return reply.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
}

/** API failures, most specific first, as messages a user can act on. */
export function fromApiError(e: unknown): ClaudeError {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
    return new ClaudeError('The server\'s Anthropic API key is not valid. Check ANTHROPIC_API_KEY where the server runs (.env.local on your own machine).', 503);
  }
  if (e instanceof Anthropic.BadRequestError) {
    return new ClaudeError(`Claude could not take this request: ${e.message}`, 400);
  }
  if (e instanceof Anthropic.RateLimitError) {
    return new ClaudeError('Too many requests at once. Wait a minute and try again.', 429);
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return new ClaudeError('Could not reach Claude. Check the internet connection and try again.', 502);
  }
  if (e instanceof Anthropic.APIError) {
    return new ClaudeError(`Claude is not answering properly just now (${e.status ?? 'no status'}). Try again shortly.`, 502);
  }
  return new ClaudeError(`Something went wrong: ${e instanceof Error ? e.message : String(e)}`, 500);
}
