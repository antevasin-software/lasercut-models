import { useId, useState } from 'react';
import type { SketchReading } from '../../core/sketchReading.ts';
import type { DesignSpec } from '../../core/types.ts';
import { askServer, NeedsPasscode } from '../claudeApi.ts';
import { PasscodeAsk } from '../controls/PasscodeAsk.tsx';
import { prepareImage, type Prepared } from '../prepareImage.ts';
import { applyReading, type Applied } from '../sketch.ts';

interface Props {
  spec: DesignSpec;
  onUse(spec: DesignSpec): void;
  onBack(): void;
}

type State =
  | { stage: 'choose' }
  | { stage: 'ready'; image: Prepared }
  | { stage: 'reading'; image: Prepared }
  | { stage: 'read'; image: Prepared; reading: SketchReading; applied: Applied }
  | { stage: 'failed'; image?: Prepared; error: string; passcode?: boolean };

export function SketchScreen({ spec, onUse, onBack }: Props) {
  const [state, setState] = useState<State>({ stage: 'choose' });
  const inputId = useId();
  const image = 'image' in state ? state.image : undefined;

  const choose = async (file: File | undefined) => {
    if (!file) return;
    try {
      setState({ stage: 'ready', image: await prepareImage(file) });
    } catch (e) {
      setState({ stage: 'failed', error: e instanceof Error ? e.message : String(e) });
    }
  };

  const read = async () => {
    if (!image) return;
    setState({ stage: 'reading', image });
    try {
      const json = await askServer<{ reading?: SketchReading }>('/api/read-sketch',
        { mediaType: image.mediaType, data: image.data }, 'Could not reach the sketch reader. Is the server running?');
      if (!json.reading) throw new Error('The sketch reader did not answer.');
      setState({ stage: 'read', image, reading: json.reading, applied: applyReading(spec, json.reading) });
    } catch (e) {
      setState({ stage: 'failed', image, error: e instanceof Error ? e.message : String(e), passcode: e instanceof NeedsPasscode });
    }
  };

  return (
    <div className="sketch-screen">
      <header>
        <button type="button" className="back" onClick={onBack}>← Back to the design</button>
        <h1>Start from a sketch or photo</h1>
      </header>
      <p className="note">
        A drawing, a photo of one, or a photo of a house you like. Claude reads its shape and proportions and
        sets the sliders; you then correct anything it got wrong. It cannot tell the real size, so the width stays yours.
      </p>

      <div className="pick">
        <label htmlFor={inputId} className="file-button">{image ? 'Choose a different image' : 'Choose an image'}</label>
        <input id={inputId} type="file" accept="image/*" className="visually-hidden"
          onChange={(e) => { void choose(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
        {image && state.stage !== 'read' && (
          <button type="button" className="primary" onClick={read} disabled={state.stage === 'reading'}>
            {state.stage === 'reading' ? 'Reading…' : 'Read the sketch'}
          </button>
        )}
      </div>

      {state.stage === 'failed' && (state.passcode
        ? <PasscodeAsk message={state.error} onSaved={() => void read()} />
        : <p className="alert" role="alert">{state.error}</p>)}
      {state.stage === 'reading' && <p className="note" aria-live="polite">Claude is reading the image. This takes a few seconds.</p>}

      <div className="sketch-body">
        {image && <img className="sketch-preview" src={image.previewUrl} alt="The chosen sketch" />}
        {state.stage === 'read' && (
          <section className="reading" aria-label="What Claude read">
            <p className="seen">{state.reading.seen}</p>
            <p className="note">Confidence: {state.reading.confidence}.</p>
            <h2>Sets</h2>
            <ul>{state.applied.set.map((s) => <li key={s}>{s}</li>)}</ul>
            {state.applied.notes.length > 0 && (
              <>
                <h2>Notes</h2>
                <ul>{state.applied.notes.map((n) => <li key={n}>{n}</li>)}</ul>
              </>
            )}
            <div className="reading-actions">
              <button type="button" className="primary" onClick={() => onUse(state.applied.spec)}>Use this and adjust it</button>
              <button type="button" onClick={() => setState({ stage: 'ready', image: state.image })}>Read again</button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
