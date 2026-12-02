// "Describe a change", with a stand-in for Claude: no request leaves the machine.
import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import type { CreateMessage } from '../../server/claude.ts';
import { describeChange } from '../../server/describeChange.ts';
import { handleChangeRequest } from '../../server/sketchRoute.ts';
import { changeReplySchema, checkChangeRequest, parseChangeReply } from '../../src/core/designChange.ts';
import { applyChange, changeRequest } from '../../src/app/describe.ts';
import { SLIDERS } from '../../src/app/controls/sliders.ts';
import { designReducer, initialSpec } from '../../src/app/state.ts';

type Params = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;

function fakeClaude(reply: object) {
  const calls: Params[] = [];
  const create: CreateMessage = async (body) => {
    calls.push(body);
    return { content: [{ type: 'text', text: JSON.stringify(reply) }], stop_reason: 'end_turn' } as unknown as Anthropic.Beta.Messages.BetaMessage;
  };
  return { create, calls };
}

const keys = SLIDERS.map((d) => d.key as string);
const PLINTH = {
  summary: 'Nothing could be changed.',
  changes: [],
  not_possible: 'The gabled box has no plinth part: it can only change the sizes of the parts it already has.',
};
const OVERHANG = {
  summary: 'Made the roof stick out further at the front.',
  changes: [{ key: 'frontOverhang', value: 40, reason: 'more shelter over the entrance' }],
  not_possible: '',
};

describe('the request Claude gets', () => {
  it('lists every setting, the template and its limits, and the user\'s words set apart', async () => {
    const { create, calls } = fakeClaude(PLINTH);
    await describeChange(create, changeRequest(initialSpec(), 'add a plinth to the bottom'));
    const p = calls[0];
    const text = p.messages[0].content as string;
    for (const d of SLIDERS) expect(text).toContain(`- ${d.key} ("${d.label}")`);
    expect(text).toContain('Template: Gabled box.');
    expect(text).toContain('no extra parts other than the plinth, perch, canopy and tray');
    expect(text).toContain('<request>\nadd a plinth to the bottom\n</request>');
    expect(p.model).toBe('claude-opus-5-5');
    expect(p.fallbacks).toBe('default');
    const schema = (p.output_config as unknown as { format: { schema: ReturnType<typeof changeReplySchema> } }).format.schema;
    expect(schema.properties.changes.items.properties.key.enum).toEqual(keys);
  });

  it('accepts only known settings with numbers', () => {
    expect(() => parseChangeReply({ ...OVERHANG, changes: [{ key: 'plinthHeight', value: 20, reason: '' }] }, keys)).toThrow(/names no known setting/);
    expect(() => parseChangeReply({ ...OVERHANG, changes: [{ key: 'pitch', value: 'steep', reason: '' }] }, keys)).toThrow(/has no number/);
    expect(parseChangeReply(PLINTH, keys).notPossible).toContain('no plinth part');
  });
});

describe('the route', () => {
  it('needs a key, and a description', async () => {
    expect((await handleChangeRequest(changeRequest(initialSpec(), 'x'), null)).status).toBe(503);
    const { create, calls } = fakeClaude(OVERHANG);
    expect((await handleChangeRequest(changeRequest(initialSpec(), '   '), create)).json).toEqual({ error: 'Describe the change you want.' });
    expect(checkChangeRequest({ ...changeRequest(initialSpec(), 'x'), settings: [{ key: 'a' }] })).toBe('A setting in the request is malformed.');
    expect(calls).toHaveLength(0);
  });

  it('returns the reply', async () => {
    const { create } = fakeClaude(OVERHANG);
    const r = await handleChangeRequest(changeRequest(initialSpec(), 'more overhang at the front'), create);
    expect(r).toMatchObject({ status: 200, json: { reply: { changes: [{ key: 'frontOverhang', value: 40 }] } } });
  });
});

describe('applying the answer', () => {
  it('sets the settings and says what changed', () => {
    const { spec, changed } = applyChange(initialSpec(), parseChangeReply(OVERHANG, keys));
    expect(spec.bodies[0].roof).toMatchObject({ front: 40 });
    expect(changed).toEqual(['Roof overhang at the front: 20 mm → 40 mm (more shelter over the entrance)']);
  });

  it('changes nothing for a plinth', () => {
    const before = initialSpec();
    const r = applyChange(before, parseChangeReply(PLINTH, keys));
    expect(r.spec).toBe(before);
    expect(r.changed).toEqual([]);
  });

  it('clamps to the slider and says so', () => {
    const r = applyChange(initialSpec(), parseChangeReply({ ...OVERHANG, changes: [{ key: 'pitch', value: 70, reason: '' }] }, keys));
    expect(r.spec.bodies[0].roof).toMatchObject({ pitch: 55 });
    expect(r.changed[0]).toBe('Roof pitch: 40° → 55°, the nearest the slider allows to 70');
  });

  it('sets the entrance before its height, whatever order Claude gives them in', () => {
    const noHole = designReducer(initialSpec(), { type: 'set', key: 'entrance', value: 0 });
    const r = applyChange(noHole, parseChangeReply({ ...OVERHANG, changes: [
      { key: 'entranceHeight', value: 0.5, reason: '' }, { key: 'entrance', value: 32, reason: '' },
    ] }, keys));
    expect(r.spec.features).toContainEqual(expect.objectContaining({ kind: 'roundHole', diameter: 32, heightRatio: 0.5 }));
  });

  it('reports a change that makes no difference', () => {
    const r = applyChange(initialSpec(), parseChangeReply({ ...OVERHANG, changes: [{ key: 'pitch', value: 40, reason: 'already right' }] }, keys));
    expect(r.unchanged).toEqual(['Roof pitch: stays 40° (already right)']);
  });
});
