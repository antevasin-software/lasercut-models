import { useRef, useState, type Dispatch } from 'react';
import type { DesignSpec } from '../../core/types.ts';
import { designFileName, designFileText, openDesignText, shareHash } from '../designFile.ts';
import { saveFile } from '../download.ts';
import type { DesignAction } from '../state.ts';

export interface Notice { kind: 'info' | 'error'; text: string; notes?: string[]; link?: string }

interface Props {
  spec: DesignSpec;
  dispatch: Dispatch<DesignAction>;
  notice: Notice | null;
  setNotice(n: Notice | null): void;
}

/** Save the design to a file, open one, or copy a link that holds it. */
export function SaveShare({ spec, dispatch, notice, setNotice }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const open = async (file: File) => {
    setBusy(true);
    try {
      const opened = openDesignText(await file.text(), spec);
      if ('error' in opened) {
        setNotice({ kind: 'error', text: `${file.name}: ${opened.error}` });
      } else {
        dispatch({ type: 'load', spec: opened.spec });
        setNotice({ kind: 'info', text: `Opened ${file.name}.`, notes: opened.notes });
      }
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const link = `${location.origin}${location.pathname}#${shareHash(spec)}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice({ kind: 'info', text: 'Link copied. Anyone who opens it sees this design.', link });
    } catch {
      // No clipboard (an insecure page, such as the app opened by address on a phone): show it to copy by hand.
      setNotice({ kind: 'info', text: 'Copy this link. Anyone who opens it sees this design.', link });
    }
  };

  return (
    <section className="save-share" aria-label="Save and share">
      <div className="save-share-buttons">
        <button type="button" onClick={() => saveFile(designFileName(spec), designFileText(spec), 'application/json')}>Save design</button>
        <button type="button" onClick={() => void share()}>Share link</button>
      </div>
      <div className="save-share-buttons">
        <button type="button" onClick={() => fileInput.current?.click()} disabled={busy}>Open design…</button>
      </div>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Design file to open"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';   // so the same file can be opened again
          if (f) void open(f);
        }} />
      {notice && (
        <div className={notice.kind === 'error' ? 'save-share-notice alert' : 'save-share-notice'} role={notice.kind === 'error' ? 'alert' : 'status'}>
          <p>{notice.text}</p>
          {notice.notes && notice.notes.length > 0 && <ul>{notice.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          {notice.link && <input className="share-link" readOnly value={notice.link} aria-label="Share link" onFocus={(e) => e.target.select()} />}
          <button type="button" className="dismiss" onClick={() => setNotice(null)}>OK</button>
        </div>
      )}
    </section>
  );
}
