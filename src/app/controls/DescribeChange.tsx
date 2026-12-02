import { useId, useLayoutEffect, useRef, useState, type Dispatch } from 'react';
import type { ChangeReply } from '../../core/designChange.ts';
import { MAX_REQUEST_LENGTH } from '../../core/designChange.ts';
import type { DesignSpec } from '../../core/types.ts';
import { applyChange, changeRequest, type ChangeResult } from '../describe.ts';
import type { DesignAction } from '../state.ts';
import { loadWishes, saveWishes, type Wish } from '../wishes.ts';

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
}

type State =
  | { stage: 'idle' }
  | { stage: 'asking' }
  | { stage: 'done'; words: string; reply: ChangeReply; result: ChangeResult; before: DesignSpec; undone: boolean }
  | { stage: 'failed'; error: string };

/** Describe a change in words; Claude sets the design's settings to match, or says what it cannot do. */
export function DescribeChange({ spec, dispatch }: Props) {
  const id = useId();
  const [words, setWords] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  // Grow and shrink with the text, up to the CSS max-height, after which it scrolls.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [words]);
  const [state, setState] = useState<State>({ stage: 'idle' });
  const [wishes, setWishes] = useState<Wish[]>(loadWishes);

  const ask = async () => {
    const text = words.trim();
    if (!text) return;
    setState({ stage: 'asking' });
    try {
      const res = await fetch('/api/describe-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changeRequest(spec, text)),
      });
      const json = await res.json().catch(() => ({})) as { reply?: ChangeReply; error?: string };
      if (!res.ok || !json.reply) throw new Error(json.error ?? `Claude did not answer (${res.status}).`);
      const result = applyChange(spec, json.reply);
      if (result.spec !== spec) dispatch({ type: 'load', spec: result.spec });
      if (json.reply.notPossible) {
        const next = [...wishes, { request: text, why: json.reply.notPossible, at: new Date().toISOString() }];
        setWishes(next);
        saveWishes(next);
      }
      setState({ stage: 'done', words: text, reply: json.reply, result, before: spec, undone: false });
      setWords('');
    } catch (e) {
      const msg = e instanceof TypeError ? 'Could not reach Claude. Is the dev server running?' : e instanceof Error ? e.message : String(e);
      setState({ stage: 'failed', error: msg });
    }
  };

  return (
    <section className="describe" aria-label="Describe a change">
      <label htmlFor={id}>Describe a change</label>
      <textarea
        ref={box}
        id={id}
        rows={2}
        maxLength={MAX_REQUEST_LENGTH}
        placeholder="For example: a smaller entrance for blue tits"
        value={words}
        onChange={(e) => setWords(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void ask(); }}
      />
      <button type="button" className="ask" onClick={() => void ask()} disabled={state.stage === 'asking' || words.trim() === ''}>
        {state.stage === 'asking' ? 'Asking Claude…' : 'Ask Claude'}
      </button>
      <p className="note">Claude changes the same settings you can, within their ranges. It cannot add new parts yet.</p>

      {state.stage === 'failed' && <p className="alert" role="alert">{state.error}</p>}
      {state.stage === 'done' && (
        <div className="describe-result" aria-live="polite">
          <p className="asked">“{state.words}”</p>
          <p>{state.reply.summary}</p>
          {state.result.changed.length > 0 && <ul>{state.result.changed.map((c) => <li key={c}>{c}</li>)}</ul>}
          {state.result.unchanged.length > 0 && <ul className="muted">{state.result.unchanged.map((c) => <li key={c}>{c}</li>)}</ul>}
          {state.reply.notPossible && <p className="not-possible"><strong>Not possible yet:</strong> {state.reply.notPossible}</p>}
          {state.result.changed.length > 0 && !state.undone && (
            <button type="button" className="undo" onClick={() => {
              dispatch({ type: 'load', spec: state.before });
              setState({ ...state, undone: true });
            }}>Undo this change</button>
          )}
          {state.undone && <p className="note">Undone.</p>}
        </div>
      )}

      {wishes.length > 0 && (
        <details className="wishes">
          <summary>Asked for but not built yet ({wishes.length})</summary>
          <ul>{wishes.map((w) => <li key={w.at}><strong>{w.request}</strong> {w.why}</li>)}</ul>
          <button type="button" onClick={() => { setWishes([]); saveWishes([]); }}>Clear the list</button>
        </details>
      )}
    </section>
  );
}
