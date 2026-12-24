import { useState } from 'react';
import { Palette } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';
import { coverOf } from '../../state/document.js';
import Button from '../common/Button.jsx';
import LogoField from '../common/LogoField.jsx';
import PosterArt from '../common/PosterArt.jsx';
import ThemeDialog from '../common/ThemeDialog.jsx';

export default function StepBasics({ draft, updateDraft }) {
  const [themeOpen, setThemeOpen] = useState(false);
  const { theme } = useTheme();
  const store = (key) => (event) => updateDraft({ [key]: event.target.value });

  return (
    <div className="basics">
      <div className="stack gap-md">
        <div>
          <label className="label" htmlFor="quiz-name">
            Quiz name
          </label>
          <input
            id="quiz-name"
            className="input"
            placeholder="Inter-college quiz night"
            value={draft.name}
            onChange={store('name')}
          />
        </div>
        <div>
          <label className="label" htmlFor="host-password">
            Host password
          </label>
          <input
            id="host-password"
            className="input"
            type="password"
            placeholder="Only you use this, to open the quiz master’s desk"
            value={draft.hostPassword}
            onChange={store('hostPassword')}
            autoComplete="new-password"
          />
        </div>
        <div>
          <label className="label" htmlFor="quiz-description">
            Description (optional)
          </label>
          <textarea
            id="quiz-description"
            className="textarea"
            rows={2}
            placeholder="A line about your quiz"
            value={draft.description}
            onChange={store('description')}
          />
        </div>
        <div>
          <span className="label">Quiz logo (optional)</span>
          <LogoField
            logo={draft.logoDataUrl}
            onChange={(logoDataUrl) => updateDraft({ logoDataUrl })}
          />
        </div>
      </div>

      <aside className="basics-look">
        <PosterArt cover={coverOf({ ...draft, theme })} name={draft.name.trim() || 'Your quiz'} />
        <Button block icon={Palette} onClick={() => setThemeOpen(true)}>
          Theme: {theme.name}
        </Button>
      </aside>

      {themeOpen && <ThemeDialog onClose={() => setThemeOpen(false)} />}
    </div>
  );
}
