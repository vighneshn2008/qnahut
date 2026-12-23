import { useEffect, useState } from 'react';
import { Minus, Palette, Square, Copy, X } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import ThemeDialog from '../common/ThemeDialog.jsx';
import Button from '../common/Button.jsx';

const windowControls = typeof window !== 'undefined' ? window.qnahutWindowControls : undefined;

export default function TopBar() {
  const { quiz, role, reset } = useQuiz();
  const { view, setView } = useNavigation();
  // Team phones and the remote get the brand only: nothing that changes the quiz.
  const isGuest = view === VIEWS.JOIN || view === VIEWS.TEAM || view === VIEWS.REMOTE;
  const [themeOpen, setThemeOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!windowControls) return;
    windowControls.isMaximized().then(setMaximized);
    return windowControls.onMaximizedChange(setMaximized);
  }, []);

  function handleLogoClick() {
    if (view === VIEWS.TEAM || view === VIEWS.REMOTE) return;
    setView(quiz && role === 'host' ? VIEWS.HOST : VIEWS.LANDING);
  }

  function handleExit() {
    const confirmed = window.confirm(
      'Exit this quiz? Teams will be left waiting. Export a package first if you want to reopen it.',
    );
    if (!confirmed) return;
    reset();
    setView(VIEWS.LANDING);
  }

  function handleTitleDoubleClick(event) {
    if (windowControls && event.target === event.currentTarget) {
      windowControls.toggleMaximize();
    }
  }

  return (
    <>
      <header
        className={`row topbar ${view === VIEWS.LANDING ? 'topbar-landing' : ''}`}
        onDoubleClick={handleTitleDoubleClick}
      >
        <button onClick={handleLogoClick} className="topbar-brand">
          <img src="/logo.png" alt="" />
          <span>QNAHUT</span>
        </button>

        <div className="row gap-md topbar-actions">
          {!isGuest && (
            <Button variant="ghost" icon={Palette} onClick={() => setThemeOpen(true)}>
              Theme
            </Button>
          )}
          {!isGuest && role === 'host' && quiz && (
            <Button variant="ghost" onClick={handleExit}>
              Exit quiz
            </Button>
          )}
          {windowControls && (
            <div className="titlebar-controls" role="group" aria-label="Window controls">
              <button
                type="button"
                className="titlebar-btn"
                onClick={() => windowControls.minimize()}
                title="Minimize"
                aria-label="Minimize"
              >
                <Minus size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="titlebar-btn"
                onClick={() => windowControls.toggleMaximize()}
                title={maximized ? 'Restore' : 'Maximize'}
                aria-label={maximized ? 'Restore' : 'Maximize'}
              >
                {maximized ? (
                  <Copy size={14} aria-hidden="true" />
                ) : (
                  <Square size={13} aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                className="titlebar-btn titlebar-btn-close"
                onClick={() => windowControls.close()}
                title="Close"
                aria-label="Close"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </header>
      {themeOpen && <ThemeDialog onClose={() => setThemeOpen(false)} />}
    </>
  );
}
