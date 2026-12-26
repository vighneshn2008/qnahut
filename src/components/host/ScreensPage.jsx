import { useState } from 'react';
import { ArrowLeft, MonitorPlay } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useQrCode, useShareAddress } from '../../hooks/useJoinCode.js';
import { openBigScreen } from '../../utils/sync.js';
import Button from '../common/Button.jsx';
import Address from './Address.jsx';
import NetworkHint from './NetworkHint.jsx';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Everything the quiz master connects: the big screen and their own phone. */
export default function ScreensPage({ onBack }) {
  return (
    <main className="sub-page">
      <header className="sub-head">
        <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>
          Desk
        </Button>
        <h1>Screens and remote</h1>
      </header>
      <div className="screens">
        <BigScreen />
        <PhoneRemote />
      </div>
      <NetworkHint />
    </main>
  );
}

function BigScreen() {
  const { quiz, screenCode, watchers } = useQuiz();
  const { origin, name } = useShareAddress();
  const link = `${origin}/screen`;
  const qr = useQrCode(screenCode && `${link}#code=${screenCode}`);
  return (
    <section className="screen-card">
      <h2>Big screen</h2>
      <p>Projector plugged into this computer?</p>
      <Button variant="primary" icon={MonitorPlay} onClick={() => openBigScreen(quiz.id)}>
        Open it here
      </Button>
      <p className="screen-or">On another computer or a smart TV</p>
      {qr ? (
        <img className="qr" src={qr} alt="QR code for the big screen" />
      ) : (
        <div className="qr" />
      )}
      <p>
        Scan, or open <Address origin={origin} name={name} path="/screen" /> and type
      </p>
      <strong className="big-code">
        {screenCode.slice(0, 3)} {screenCode.slice(3)}
      </strong>
      <p className={`screen-state on-air ${watchers.screens > 0 ? 'is-on' : ''}`} role="status">
        {watchers.screens > 0 ? `${plural(watchers.screens, 'screen')} on` : 'No screen open yet'}
      </p>
    </section>
  );
}

function PhoneRemote() {
  const { quiz, watchers, disconnectRemotes } = useQuiz();
  const [changing, setChanging] = useState(false);
  const { origin, name } = useShareAddress();
  const link = `${origin}/remote`;
  const hasPassword = Boolean(quiz.passwordHash);
  const qr = useQrCode(hasPassword ? `${link}?quiz=${encodeURIComponent(quiz.id)}` : '');

  if (!hasPassword || changing) {
    return (
      <section className="screen-card">
        <h2>Your phone as a remote</h2>
        <p>
          {hasPassword
            ? 'Phones that are connected now will have to sign in again.'
            : 'Choose a password first. Without it, anyone on the Wi-Fi could run your quiz.'}
        </p>
        <PasswordForm onDone={() => setChanging(false)} canCancel={hasPassword} />
      </section>
    );
  }

  return (
    <section className="screen-card">
      <h2>Your phone as a remote</h2>
      <p>Move on, run the timer and choose what’s on the big screen.</p>
      {qr ? (
        <img className="qr" src={qr} alt="QR code for the phone remote" />
      ) : (
        <div className="qr" />
      )}
      <p>
        Scan, or open <Address origin={origin} name={name} path="/remote" />. It asks for your host
        password.
      </p>
      <p className={`screen-state on-air ${watchers.remotes > 0 ? 'is-on' : ''}`} role="status">
        {watchers.remotes > 0 ? `${plural(watchers.remotes, 'phone')} connected` : 'No phone yet'}
      </p>
      <div className="row gap-sm wrap">
        {watchers.remotes > 0 && <Button onClick={disconnectRemotes}>Disconnect phones</Button>}
        <Button variant="ghost" onClick={() => setChanging(true)}>
          Change password
        </Button>
      </div>
    </section>
  );
}

function PasswordForm({ onDone, canCancel }) {
  const { quiz, setHostPassword } = useQuiz();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    // Whoever sets the password is already at the desk. Said first, because the
    // desk looks for it as soon as the quiz has a password.
    window.sessionStorage.setItem(`qnahut:host-auth:${quiz.id}`, 'true');
    try {
      await setHostPassword(password);
      onDone();
    } catch (problem) {
      setError(problem.message);
    }
  }

  return (
    <form className="screen-form" onSubmit={handleSubmit}>
      <label className="label" htmlFor="remote-new-password">
        Host password
      </label>
      <input
        id="remote-new-password"
        className="input"
        type="password"
        autoComplete="new-password"
        minLength={4}
        required
        autoFocus
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button variant="primary" type="submit" block disabled={password.trim().length < 4}>
        Set password
      </Button>
      {canCancel && (
        <Button variant="ghost" type="button" block onClick={onDone}>
          Cancel
        </Button>
      )}
    </form>
  );
}
