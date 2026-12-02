import { useId, useState } from 'react';
import { savePasscode } from '../claudeApi.ts';

interface Props {
  message: string;     // from the server: no passcode yet, or a wrong one
  onSaved(): void;     // try the request again
}

/** Asks for the site's passcode when the server wants one, then retries. */
export function PasscodeAsk({ message, onSaved }: Props) {
  const id = useId();
  const [code, setCode] = useState('');
  const use = () => {
    const c = code.trim();
    if (!c) return;
    savePasscode(c);
    onSaved();
  };
  return (
    <form className="passcode" onSubmit={(e) => { e.preventDefault(); use(); }}>
      <p className="alert" role="alert">{message}</p>
      <label htmlFor={id}>Passcode</label>
      <div className="passcode-row">
        <input id={id} type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.currentTarget.value)} />
        <button type="submit" disabled={code.trim() === ''}>Use it</button>
      </div>
      <p className="note">Ask whoever runs this site. It is kept in this browser.</p>
    </form>
  );
}
