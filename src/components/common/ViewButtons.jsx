import { PROJECTOR_VIEWS } from '../../data/projectorViews.js';

/** Chooses what the big screen shows, from the desk or the remote. */
export default function ViewButtons({ chosen, onChoose }) {
  return (
    <div className="view-grid" role="group" aria-label="On the big screen">
      {PROJECTOR_VIEWS.map(({ view, label, icon: Icon }) => (
        <button
          key={view}
          type="button"
          className="view-button"
          aria-pressed={chosen === view}
          onClick={() => onChoose(view)}
        >
          <Icon size={18} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}
