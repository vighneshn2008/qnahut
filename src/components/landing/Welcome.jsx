import { ArrowRight } from 'lucide-react';
import { markWelcomed, useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import Button from '../common/Button.jsx';
import Landing from './Landing.jsx';

/** The intro inside the app: once on the first start, later only when asked for. */
export default function Welcome() {
  const { theme, setTheme } = useTheme();
  const { setView } = useNavigation();

  function enter() {
    markWelcomed();
    setView(VIEWS.HOME);
  }

  const start = (
    <Button variant="primary" className="btn-big" onClick={enter}>
      Get started <ArrowRight size={20} aria-hidden="true" />
    </Button>
  );
  return <Landing theme={theme} setTheme={setTheme} actions={start} finalAction={start} />;
}
