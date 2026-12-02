// The sketch reader, with a stand-in for Claude: no request leaves the machine and nothing is billed.
import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { MODEL, readSketch, SketchError, type CreateMessage } from '../../server/readSketch.ts';
import { handleSketchRequest } from '../../server/sketchRoute.ts';
import { parseReading, SKETCH_READING_SCHEMA } from '../../src/core/sketchReading.ts';
import { applyReading } from '../../src/app/sketch.ts';
import { initialSpec } from '../../src/app/state.ts';

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

const GOOD = {
  shape: 'gabled_box', seen: 'A birdhouse with a pointed roof and a round hole.', width_mm: 0,
  depth_ratio: 1.0, wall_ratio: 1.3, roof_pitch_deg: 45,
  entrance: { present: true, diameter_ratio: 0.2, height_ratio: 0.7 },
  porch_ratio: 0.3, parts: { plinth_ratio: 0, perch_ratio: 0, canopy_ratio: 0, tray: false },
  hanging: true, guessed: ['depth'], not_built: ['chimney'], confidence: 'medium',
};

/** A stand-in for Claude that records the request and answers with the given text and stop reason. */
function fakeClaude(text: string, stop: Anthropic.Beta.Messages.BetaMessage['stop_reason'] = 'end_turn') {
  const calls: Params[] = [];
  const create: CreateMessage = async (body) => {
    calls.push(body);
    return { content: [{ type: 'text', text }], stop_reason: stop } as unknown as Anthropic.Beta.Messages.BetaMessage;
  };
  return { create, calls };
}

const IMAGE = { mediaType: 'image/jpeg' as const, data: 'AAAA' };

describe('reading schema', () => {
  it('requires every field and allows no others, as structured outputs needs', () => {
    expect(SKETCH_READING_SCHEMA.additionalProperties).toBe(false);
    expect([...SKETCH_READING_SCHEMA.required].sort()).toEqual(Object.keys(SKETCH_READING_SCHEMA.properties).sort());
    const e = SKETCH_READING_SCHEMA.properties.entrance;
    expect([...e.required].sort()).toEqual(Object.keys(e.properties).sort());
    const parts = SKETCH_READING_SCHEMA.properties.parts;
    expect(parts.additionalProperties).toBe(false);
    expect([...parts.required].sort()).toEqual(Object.keys(parts.properties).sort());
  });

  it('parses a good reply and rejects a broken one', () => {
    expect(parseReading(GOOD)).toMatchObject({ pitch: 45, entrance: { present: true, diameterRatio: 0.2 } });
    expect(() => parseReading({ ...GOOD, roof_pitch_deg: 'steep' })).toThrow(/roof_pitch_deg is not a number/);
    expect(() => parseReading({ ...GOOD, confidence: 'sure' })).toThrow(/confidence is not one of/);
  });
});

describe('asking Claude', () => {
  it('sends the image to Claude Opus 5.5 with the schema, medium effort and refusal fallbacks', async () => {
    const { create, calls } = fakeClaude(JSON.stringify(GOOD));
    await readSketch(create, IMAGE);
    const p = calls[0];
    expect(p.model).toBe(MODEL);
    expect(MODEL).toBe('claude-opus-5-5');
    expect(p.fallbacks).toBe('default');
    expect(p.betas).toContain('server-side-fallback-2026-07-01');
    expect(p.output_config).toMatchObject({ effort: 'medium', format: { type: 'json_schema' } });
    expect(p.messages[0].content).toContainEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } });
    expect(p).not.toHaveProperty('thinking');   // thinking cannot be turned off on Opus 5.5; effort is the control
  });

  it('turns a refusal into words for the user', async () => {
    const { create } = fakeClaude('', 'refusal');
    await expect(readSketch(create, IMAGE)).rejects.toThrow('Claude would not read this image');
  });

  it('turns a reply that is not a design into words for the user', async () => {
    const { create } = fakeClaude('{"shape": "gabled_box"}');
    await expect(readSketch(create, IMAGE)).rejects.toBeInstanceOf(SketchError);
  });

  it('turns an API error into words for the user', async () => {
    const create: CreateMessage = async () => { throw new Anthropic.APIConnectionError({ message: 'offline' }); };
    await expect(readSketch(create, IMAGE)).rejects.toThrow('Could not reach Claude');
  });
});

describe('the route', () => {
  it('says how to set up the key when there is none', async () => {
    const r = await handleSketchRequest({ mediaType: 'image/jpeg', data: 'AAAA' }, null);
    expect(r.status).toBe(503);
    expect(r.json).toEqual({ error: expect.stringContaining('ANTHROPIC_API_KEY') });
  });

  it('refuses anything that is not an image', async () => {
    const { create, calls } = fakeClaude(JSON.stringify(GOOD));
    expect((await handleSketchRequest({ mediaType: 'application/pdf', data: 'AAAA' }, create)).status).toBe(400);
    expect((await handleSketchRequest('hello', create)).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('returns the reading', async () => {
    const { create } = fakeClaude(JSON.stringify(GOOD));
    const r = await handleSketchRequest({ mediaType: 'image/jpeg', data: 'AAAA' }, create);
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ reading: { shape: 'gabled_box', wallRatio: 1.3 } });
  });
});

describe('applying a reading', () => {
  const reading = parseReading(GOOD);

  it('sets the sliders from the proportions and keeps the user\'s width', () => {
    const before = initialSpec();
    const { spec, set } = applyReading(before, reading);
    const b = spec.bodies[0];
    expect(b.width).toBe(150);
    expect([b.depthRatio, b.wallRatio]).toEqual([1.0, 1.3]);
    expect(b.roof).toMatchObject({ pitch: 45 });
    expect(b.base.porch).toBe(45);                                  // 0.3 x 150
    expect(spec.features).toContainEqual(expect.objectContaining({ kind: 'roundHole', diameter: 30, heightRatio: 0.7 }));
    expect(set).toContain('Roof pitch: 45°');
  });

  it('uses a width written on the drawing, clamped to the slider', () => {
    expect(applyReading(initialSpec(), { ...reading, widthMm: 180 }).spec.bodies[0].width).toBe(180);
    const big = applyReading(initialSpec(), { ...reading, widthMm: 900 });
    expect(big.spec.bodies[0].width).toBe(250);
    expect(big.notes[0]).toContain('set to 250 mm');
  });

  it('keeps every value inside its slider range', () => {
    const wild = applyReading(initialSpec(), { ...reading, pitch: 80, depthRatio: 5, wallRatio: 0.1, porchRatio: -1 });
    const b = wild.spec.bodies[0];
    expect(b.roof).toMatchObject({ pitch: 55 });
    expect([b.depthRatio, b.wallRatio, b.base.porch]).toEqual([1.3, 0.7, 7]);   // the porch slider starts at 7 mm
  });

  it('removes the entrance when there is none, and says what was left out', () => {
    const { spec, notes } = applyReading(initialSpec(), { ...reading, entrance: { present: false, diameterRatio: 0, heightRatio: 0 }, shape: 'other' });
    expect(spec.features.some((f) => f.kind === 'roundHole')).toBe(false);
    expect(notes.join(' ')).toContain('Not built yet, so left out: chimney.');
    expect(notes.join(' ')).toContain('does not look like a gabled box');
  });

  it('adds the parts it sees, and none it does not', () => {
    const parts = { plinthRatio: 0.2, perchRatio: 0.25, canopyRatio: 0.3, tray: true };
    const { spec, set } = applyReading(initialSpec(), { ...reading, parts });
    expect(spec.addOns).toEqual(expect.arrayContaining([
      { kind: 'plinth', body: 'main', height: 30 },
      { kind: 'perch', body: 'main', length: 38 },
      { kind: 'canopy', body: 'main', depth: 45 },
      { kind: 'tray', body: 'main', rim: 30, fill: 1 },
    ]));
    expect(set).toEqual(expect.arrayContaining(['Perch: 38 mm', 'Canopy: 45 mm', 'Tray: 30 mm', 'Plinth: 30 mm']));
    // A reading replaces the design: parts it does not see are taken off.
    const plain = applyReading(spec, reading);
    expect(plain.spec.addOns).toEqual([]);
    expect(plain.set.some((x) => x.startsWith('Perch'))).toBe(false);
  });

  it('leaves out a part that cannot go on, and says why', () => {
    const { spec, notes } = applyReading(initialSpec(), {
      ...reading,
      porchRatio: 0.1,
      entrance: { present: false, diameterRatio: 0, heightRatio: 0 },
      parts: { plinthRatio: 0, perchRatio: 0.2, canopyRatio: 0.3, tray: true },
    });
    expect(spec.addOns).toEqual([]);
    expect(notes).toEqual(expect.arrayContaining([
      'Tray: seen, but left out, as it needs a porch of at least 40 mm.',
      'Perch: seen, but left out, as there is no entrance hole for it to go under.',
      'Canopy: seen, but left out, as there is no entrance hole for it to go over.',
    ]));
  });
});
