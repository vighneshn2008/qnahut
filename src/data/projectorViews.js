import {
  BarChart3,
  CircleHelp,
  ClipboardList,
  QrCode,
  Timer,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';

/** What the big screen can show, in the order a quiz night uses them. */
export const PROJECTOR_VIEWS = [
  { view: 'lobby', label: 'Join code', icon: QrCode },
  { view: 'intro', label: 'Team intros', icon: Users },
  { view: 'question', label: 'Question', icon: CircleHelp },
  { view: 'buzzer', label: 'Buzzes', icon: Zap },
  { view: 'timer', label: 'Timer', icon: Timer },
  { view: 'answers', label: 'Team answers', icon: ClipboardList },
  { view: 'leaderboard', label: 'Scores', icon: BarChart3 },
  { view: 'winners', label: 'Winners', icon: Trophy },
];
