import { useEffect, useState } from 'react';
import { ExternalLink, MonitorSmartphone, QrCode, Settings, Users } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useHostShortcuts } from '../../hooks/useHostShortcuts.js';
import { checkPassword, openBigScreen } from '../../utils/sync.js';
import MainPanel from './MainPanel.jsx';
import ScoringPanel from './ScoringPanel.jsx';
import BuzzPanel from './BuzzPanel.jsx';
import DeskRail from './DeskRail.jsx';
import InvitePage from './InvitePage.jsx';
import ScreensPage from './ScreensPage.jsx';
import TeamsPanel from './TeamsPanel.jsx';
import QuestionManager from './QuestionManager.jsx';
import SettingsPanel from './SettingsPanel.jsx';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';
import ViewButtons from '../common/ViewButtons.jsx';

// Things needed before the quiz or now and then, kept off the desk itself.
const PAGES = { invite: InvitePage, screens: ScreensPage };
const DIALOGS = { teams: TeamsPanel, questions: QuestionManager, settings: SettingsPanel };
const MENU = [
  { key: 'invite', label: 'Invite teams', icon: QrCode },
  { key: 'screens', label: 'Screens and remote', icon: MonitorSmartphone },
  { key: 'teams', label: 'Teams', icon: Users },
  { key: 'settings', label: 'Settings', icon: Settings },
];

// See useHostShortcuts.js.
const KEYS = [
  ['T', 'timer'],
  ['N', 'next'],
  ['P', 'previous'],
  ['B', 'clear buzzes'],
  ['L', 'scores'],
];

export default function HostDashboard() {
  const { quiz, role, syncError, online, watchers, setProjectorView, resumeHost } = useQuiz();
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
      !(quiz.hostPassword || quiz.passwordHash) ||
        window.sessionStorage.getItem(`qnahut:host-auth:${quiz.id}`) === 'true',
    );
  }, [quiz]);

  async function handleUnlock(event) {
    event.preventDefault();
    try {
      await checkPassword(hostPassword, quiz.passwordHash);
    } catch (error) {
      setPasswordError(error.message);
      return;
    }
    setHostPassword('');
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

  const joined = quiz.teams.filter((team) => team.connected).length;
  const isOnAir = watchers.screens > 0;
  const close = () => setOpen(null);
  const Dialog = DIALOGS[open];
  const Page = PAGES[open];
  if (Page) return <Page onBack={close} />;

  return (
    <main className="desk">
      <header className="desk-head">
        <h1>{quiz.name}</h1>
        <nav className="row gap-xs wrap" aria-label="Quiz setup">
          {MENU.map(({ key, label, icon }) => (
            <Button key={key} variant="ghost" icon={icon} onClick={() => setOpen(key)}>
              {label}
              {key === 'invite' && (
                <span className={`desk-count ${joined === quiz.teams.length ? 'is-full' : ''}`}>
                  {joined} of {quiz.teams.length} in
                </span>
              )}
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
        <DeskRail onEdit={() => setOpen('questions')} />
        <div className="stack gap-md">
          <MainPanel onManageQuestions={() => setOpen('questions')} />
          <ScoringPanel />
        </div>
        <div className="stack gap-md">
          <Panel
            title="On the big screen"
            action={
              <span className={`on-air ${isOnAir ? 'is-on' : ''}`} role="status">
                {isOnAir ? 'On air' : 'Not open'}
              </span>
            }
          >
            <ViewButtons chosen={quiz.projectorView} onChoose={setProjectorView} />
            <Button
              block
              variant={isOnAir ? 'default' : 'primary'}
              icon={ExternalLink}
              className="open-screen"
              onClick={() => openBigScreen(quiz.id)}
            >
              Open the big screen
            </Button>
          </Panel>
          <BuzzPanel />
          <p className="desk-keys">
            {KEYS.map(([key, what]) => (
              <span key={key}>
                <kbd>{key}</kbd> {what}
              </span>
            ))}
          </p>
        </div>
      </div>

      {Dialog && <Dialog onClose={close} />}
    </main>
  );
}
