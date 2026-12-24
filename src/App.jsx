import { useEffect } from 'react';
import { ThemeProvider, useTheme } from './context/ThemeContext.jsx';
import { QuizProvider, useQuiz } from './context/QuizContext.jsx';
import { NavigationProvider, useNavigation, VIEWS } from './context/NavigationContext.jsx';
import { usePageColour } from './hooks/usePageColour.js';
import { useTimerTick } from './hooks/useTimerTick.js';
import { setSounds } from './utils/sound.js';

import Backdrop from './components/common/Backdrop.jsx';
import TopBar from './components/layout/TopBar.jsx';
import { DialogHost, DialogProvider } from './context/DialogContext.jsx';
import { DocumentProvider } from './context/DocumentContext.jsx';
import Home from './components/home/Home.jsx';
import Welcome from './components/landing/Welcome.jsx';
import ScreenJoin from './components/projector/ScreenJoin.jsx';
import Wizard from './components/wizard/Wizard.jsx';
import HostDashboard from './components/host/HostDashboard.jsx';
import Projector from './components/projector/Projector.jsx';
import Join from './components/join/Join.jsx';
import Team from './components/team/Team.jsx';
import RemoteControl from './components/remote/RemoteControl.jsx';

/** Pages with the studio behind them. A fade would unpin it from the window. */
const has3dPage = (view) => view === VIEWS.HOME || view === VIEWS.INTRO;

function ViewRouter() {
  const { view } = useNavigation();
  const { isRemoteMirror } = useQuiz();
  useTimerTick();

  // A pop-out projector window opened via "?view=projector&quiz=<id>" always
  // shows the projector, mirroring the host's quiz state live — it never
  // navigates anywhere else.
  if (isRemoteMirror) {
    return (
      <div className="view-fade-in">
        <Projector />
      </div>
    );
  }

  let Screen;
  switch (view) {
    case VIEWS.WIZARD:
      Screen = Wizard;
      break;
    case VIEWS.HOST:
      Screen = HostDashboard;
      break;
    case VIEWS.PROJECTOR:
      Screen = Projector;
      break;
    case VIEWS.REMOTE:
      Screen = RemoteControl;
      break;
    case VIEWS.JOIN:
      Screen = Join;
      break;
    case VIEWS.TEAM:
      Screen = Team;
      break;
    case VIEWS.SCREEN:
      Screen = ScreenJoin;
      break;
    case VIEWS.INTRO:
      Screen = Welcome;
      break;
    case VIEWS.HOME:
    default:
      Screen = Home;
  }

  // Remounting with a fresh key on view change replays the fade-in transition.
  return (
    <div key={view} className={has3dPage(view) ? undefined : 'view-fade-in'}>
      <Screen />
    </div>
  );
}

function ThemedRoot() {
  const { cssVars, theme } = useTheme();
  const { surface, entrance, buzzer, motion, frame, sounds } = theme.effects;
  usePageColour(theme);
  useEffect(() => setSounds(sounds), [sounds]);
  const { view } = useNavigation();
  const { isRemoteMirror } = useQuiz();
  const isFullBleed = view === VIEWS.PROJECTOR || isRemoteMirror;

  return (
    <div
      className="app-root"
      style={cssVars}
      data-surface={surface}
      data-entrance={entrance}
      data-buzzer={buzzer}
      data-motion={motion}
      data-frame={frame}
    >
      {!isFullBleed && !has3dPage(view) && <Backdrop />}
      {!isFullBleed && <TopBar />}
      <ViewRouter />
      <DialogHost />
    </div>
  );
}

export default function App() {
  return (
    <QuizProvider>
      <ThemeProvider>
        <NavigationProvider>
          <DialogProvider>
            <DocumentProvider>
              <ThemedRoot />
            </DocumentProvider>
          </DialogProvider>
        </NavigationProvider>
      </ThemeProvider>
    </QuizProvider>
  );
}
