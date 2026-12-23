import { useCallback, useEffect, useState } from 'react';
import {
  buildProjectorUrl,
  clearLinkCode,
  connectScreen,
  readLinkCode,
  setScreenKey,
} from '../../utils/sync.js';
import Button from '../common/Button.jsx';

/** Turns another computer or a TV into the big screen, with the code from the desk. */
export default function ScreenJoin() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const connect = useCallback(async (value) => {
    setError('');
    try {
      const { quizId, screenKey } = await connectScreen(value);
      setScreenKey(quizId, screenKey);
      window.location.replace(buildProjectorUrl(quizId));
    } catch (problem) {
      setError(problem.message);
    }
  }, []);

  useEffect(() => {
    const scanned = readLinkCode();
    if (!scanned) return;
    clearLinkCode();
    connect(scanned);
  }, [connect]);

  return (
    <main className="phone phone-message">
      <form
        className="phone-form"
        onSubmit={(event) => {
          event.preventDefault();
          connect(code);
        }}
      >
        <h1>Show the big screen here</h1>
        <label className="label" htmlFor="screen-code">
          Six digits from the quiz master’s desk, under Screens
        </label>
        <input
          id="screen-code"
          className="input phone-code"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={7}
          placeholder="123 456"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <Button variant="primary" type="submit" block disabled={code.replace(/\D/g, '').length < 6}>
          Connect
        </Button>
      </form>
    </main>
  );
}
