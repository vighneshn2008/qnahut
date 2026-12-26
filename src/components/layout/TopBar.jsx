import { useEffect, useState } from 'react';
import { Copy, Minus, Palette, Save, Square, X } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useDocument } from '../../context/DocumentContext.jsx';
import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import ThemeDialog from '../common/ThemeDialog.jsx';
import Button from '../common/Button.jsx';

const windowControls = typeof window !== 'undefined' ? window.qnahutWindowControls : undefined;

export default function TopBar() {
  const { quiz, role, remoteKey } = useQuiz();
  const { isDirty, saving, error, save, closeQuiz, clearError } = useDocument();
  const { view, setView } = useNavigation();
  // Team phones and the remote get the brand only: nothing that changes the quiz.
  const isGuest = [VIEWS.JOIN, VIEWS.TEAM, VIEWS.REMOTE, VIEWS.SCREEN].includes(view);
  const isOpen = role === 'host' && Boolean(quiz) && view === VIEWS.HOST;
  const isStudio = view === VIEWS.HOME || view === VIEWS.INTRO;
  const isSigningIn = view === VIEWS.REMOTE && !remoteKey;
  const isPhone = view === VIEWS.JOIN || view === VIEWS.TEAM || isSigningIn;
  const [themeOpen, setThemeOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!windowControls) return;
    windowControls.isMaximized().then(setMaximized);
    return windowControls.onMaximizedChange(setMaximized);
  }, []);

  function handleLogoClick() {
    if (view === VIEWS.TEAM || view === VIEWS.REMOTE) return;
    if (isOpen) closeQuiz();
    else setView(VIEWS.HOME);
  }

  function handleTitleDoubleClick(event) {
    if (windowControls && event.target === event.currentTarget) {
      windowControls.toggleMaximize();
    }
  }

  return (
    <>
      <header
        className={`row topbar ${isStudio ? 'topbar-landing' : ''} ${isPhone ? 'topbar-phone' : ''}`}
        onDoubleClick={handleTitleDoubleClick}
      >
        <button onClick={handleLogoClick} className="topbar-brand">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <span>QNAHUT</span>
        </button>

        <div className="row gap-md topbar-actions">
          {isOpen && (
            <>
              <span className="save-state" role="status">
                {saving ? 'Saving…' : isDirty ? 'Not saved' : 'Saved'}
              </span>
              <Button
                variant="ghost"
                data-tour="look"
                icon={Save}
                onClick={() => save()}
                disabled={saving || !isDirty}
                title="Save (Ctrl+S)"
              >
                Save
              </Button>
            </>
          )}
          {!isGuest && !isStudio && (
            <Button
              variant="ghost"
              data-tour="look"
              icon={Palette}
              onClick={() => setThemeOpen(true)}
            >
              Theme
            </Button>
          )}
          {isOpen && (
            <Button variant="ghost" onClick={closeQuiz}>
              Close quiz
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
      {error && isOpen && (
        <div role="alert" className="save-error">
          {error}
          <Button variant="ghost" onClick={clearError}>
            OK
          </Button>
        </div>
      )}
      {themeOpen && <ThemeDialog onClose={() => setThemeOpen(false)} />}
    </>
  );
}
