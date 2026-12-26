import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setTourStage } from '../utils/tour.js';

export const VIEWS = {
  HOME: 'home',
  INTRO: 'intro',
  WIZARD: 'wizard',
  HOST: 'host',
  PROJECTOR: 'projector',
  JOIN: 'join',
  TEAM: 'team',
  REMOTE: 'remote',
  SCREEN: 'screen',
};

const WELCOMED_KEY = 'qnahut:welcomed';

/** The intro plays the first time QNAHUT is opened, then only when asked for. */
function isFirstVisit() {
  try {
    return !window.localStorage.getItem(WELCOMED_KEY);
  } catch {
    return false;
  }
}

/** After the first intro somebody is shown around. */
export function markWelcomed() {
  if (isFirstVisit()) setTourStage('home');
  try {
    window.localStorage.setItem(WELCOMED_KEY, '1');
  } catch {
    // Without storage every visit simply starts at the home page.
  }
}

const NavigationContext = createContext(null);

function viewForPath(pathname, search = '') {
  if (pathname === '/quiz' || pathname === '/host') return VIEWS.HOST;
  if (pathname === '/remote') return VIEWS.REMOTE;
  if (pathname === '/team' && new URLSearchParams(search).get('joined') === '1') return VIEWS.TEAM;
  if (pathname === '/team' || pathname === '/join') return VIEWS.JOIN;
  if (pathname === '/screen') return VIEWS.SCREEN;
  if (pathname === '/new') return VIEWS.WIZARD;
  if (pathname === '/intro' || isFirstVisit()) return VIEWS.INTRO;
  return VIEWS.HOME;
}

function pathForView(view) {
  if (view === VIEWS.REMOTE) return '/remote';
  if (view === VIEWS.JOIN) return '/join';
  if (view === VIEWS.TEAM) return '/team?joined=1';
  if (view === VIEWS.SCREEN) return '/screen';
  if (view === VIEWS.WIZARD) return '/new';
  if (view === VIEWS.INTRO) return '/intro';
  if (view !== VIEWS.HOST) return '/';
  const activeQuizId =
    window.sessionStorage.getItem('qnahut:session-active-quiz') ||
    window.localStorage.getItem('qnahut:active-quiz');
  return activeQuizId ? `/quiz?quiz=${encodeURIComponent(activeQuizId)}` : '/quiz';
}

export function NavigationProvider({ children }) {
  const [view, setViewState] = useState(() =>
    viewForPath(window.location.pathname, window.location.search),
  );

  useEffect(() => {
    function handlePopState() {
      setViewState(viewForPath(window.location.pathname, window.location.search));
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const setView = useCallback((nextView) => {
    setViewState(nextView);
    const nextPath = pathForView(nextView);
    const currentPath = `${window.location.pathname}${window.location.search}`;
    if (currentPath !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  const value = useMemo(() => ({ view, setView }), [view, setView]);

  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error('useNavigation must be used within a NavigationProvider');
  return ctx;
}
