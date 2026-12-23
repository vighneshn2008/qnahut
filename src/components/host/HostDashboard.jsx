import { useEffect, useState } from 'react';
import { ExternalLink, ListOrdered, QrCode, Settings, Users } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useHostShortcuts } from '../../hooks/useHostShortcuts.js';
import { buildProjectorUrl } from '../../utils/sync.js';
import { PROJECTOR_VIEWS } from '../../data/projectorViews.js';
import MainPanel from './MainPanel.jsx';
import ScoringPanel from './ScoringPanel.jsx';
import BuzzPanel from './BuzzPanel.jsx';
import SharePanel from './SharePanel.jsx';
import TeamsPanel from './TeamsPanel.jsx';
import QuestionManager from './QuestionManager.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';

// Things needed before the quiz or now and then, kept off the desk itself.
const DIALOGS = [
  { key: 'share', label: 'Invite', icon: QrCode, Dialog: SharePanel },
  { key: 'teams', label: 'Teams', icon: Users, Dialog: TeamsPanel },
  { key: 'questions', label: 'Questions', icon: ListOrdered, Dialog: QuestionManager },
  { key: 'settings', label: 'Settings', icon: Settings, Dialog: SettingsPanel },
];

export default function HostDashboard() {
  const { quiz, role, syncError, online, setProjectorView, resumeHost } = useQuiz();
  const [open, setOpen] = useState(null);
  const [hostPassword, setHostPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  useHostShortcuts(isAuthenticated && !open);

  useEffect(() => {
    if (role !== 'host') resumeHost();
  }, [role, resumeHost]);

  useEffect(() => {
    if (!quiz) return;
    const path = window.location.pathname;
    if (path === '/host' || path === '/quiz') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('quiz') !== quiz.id) {
        window.history.replaceState({}, '', `${path}?quiz=${encodeURIComponent(quiz.id)}`);
      }
    }
    setIsAuthenticated(
      !quiz.hostPassword || window.sessionStorage.getItem(`qnahut:host-auth:${quiz.id}`) === 'true',
    );
  }, [quiz]);

  function handleUnlock(event) {
    event.preventDefault();
    if (hostPassword !== quiz.hostPassword) {
      setPasswordError('That password is incorrect.');
      return;
    }
    window.sessionStorage.setItem(`qnahut:host-auth:${quiz.id}`, 'true');
    setPasswordError('');
    setIsAuthenticated(true);
  }

  if (!quiz || role !== 'host') {
    return (
      <main className="container">
        <p>No quiz loaded yet. Go back and create one, or try the demo.</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="container narrow">
        <Panel>
          <form className="stack gap-md" onSubmit={handleUnlock}>
            <h1 className="page-title">Quiz master’s desk</h1>
            <div>
              <label className="label" htmlFor="host-dashboard-password">
                Host password
              </label>
              <input
                id="host-dashboard-password"
                className="input"
                type="password"
                value={hostPassword}
                onChange={(event) => setHostPassword(event.target.value)}
                autoFocus
                autoComplete="current-password"
              />
            </div>
            {passwordError && (
              <p role="alert" className="form-error">
                {passwordError}
              </p>
            )}
            <Button variant="primary" type="submit" block>
              Unlock
            </Button>
          </form>
        </Panel>
      </main>
    );
  }

  const close = () => setOpen(null);
  const Dialog = DIALOGS.find((dialog) => dialog.key === open)?.Dialog;

  return (
    <main className="desk">
      <header className="desk-head">
        <h1>{quiz.name}</h1>
        <nav className="row gap-xs wrap" aria-label="Quiz setup">
          {DIALOGS.map(({ key, label, icon }) => (
            <Button key={key} variant="ghost" icon={icon} onClick={() => setOpen(key)}>
              {label}
            </Button>
          ))}
        </nav>
      </header>

      {(syncError || !online) && (
        <div role="alert" className="sync-banner">
          {syncError || 'Reconnecting to the quiz server…'}
        </div>
      )}

      <div className="desk-grid">
        <div className="stack gap-md">
          <MainPanel onManageQuestions={() => setOpen('questions')} />
          <ScoringPanel />
        </div>
        <div className="stack gap-md">
          <Panel title="On the big screen">
            <div className="view-grid">
              {PROJECTOR_VIEWS.map(({ view, label }) => (
                <button
                  key={view}
                  type="button"
                  className="view-button"
                  aria-pressed={quiz.projectorView === view}
                  onClick={() => setProjectorView(view)}
                >
                  {label}
                </button>
              ))}
            </div>
            <Button
              block
              icon={ExternalLink}
              style={{ marginTop: 14 }}
              onClick={() =>
                window.open(
                  buildProjectorUrl(quiz.id),
                  '_blank',
                  'width=1440,height=900,minWidth=960,minHeight=640,resizable=yes,scrollbars=no',
                )
              }
            >
              Open the big screen
            </Button>
          </Panel>
          <BuzzPanel />
          <p className="desk-keys">
            <kbd>Space</kbd> timer <kbd>N</kbd> next <kbd>P</kbd> previous <kbd>B</kbd> clear buzzes{' '}
            <kbd>L</kbd> scores
          </p>
        </div>
      </div>

      {Dialog && <Dialog onClose={close} />}
    </main>
  );
}
