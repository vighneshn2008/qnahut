import { useTheme } from '../../context/ThemeContext.jsx';
import { EFFECT_OPTIONS } from '../../data/defaultTheme.js';

const GROUPS = [
  ['background', 'Background'],
  ['entrance', 'How questions appear'],
  ['buzzer', 'Phone buzzer'],
  ['motion', 'Movement'],
];

export default function EffectsEditor() {
  const { theme, setTheme } = useTheme();
  const { effects } = theme;

  return GROUPS.map(([key, label]) => (
    <div key={key} role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="choice-row">
        {EFFECT_OPTIONS[key].map(([value, name]) => (
          <button
            key={value}
            type="button"
            className="choice"
            aria-pressed={effects[key] === value}
            onClick={() => setTheme({ ...theme, effects: { ...effects, [key]: value } })}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  ));
}
