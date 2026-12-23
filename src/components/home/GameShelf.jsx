import { useNavigation, VIEWS } from '../../context/NavigationContext.jsx';
import { startDraftWith } from '../../state/draft.js';
import { KIND_GROUPS } from '../builder/itemKinds.js';

const GAMES = KIND_GROUPS.flatMap(({ kinds }) => kinds).filter(({ key }) =>
  key.startsWith('preset:'),
);

/** A new quiz that opens with one of the ready-made games already in it. */
export default function GameShelf() {
  const { setView } = useNavigation();

  function start(key) {
    startDraftWith(key);
    setView(VIEWS.WIZARD);
  }

  return (
    <section aria-labelledby="home-games">
      <h2 id="home-games">Start with a game</h2>
      <ul className="games">
        {GAMES.map(({ key, name, about, icon: Icon }, index) => (
          <li key={key}>
            <button type="button" style={{ '--n': index }} onClick={() => start(key)}>
              <Icon size={34} strokeWidth={1.75} aria-hidden="true" />
              <strong>{name}</strong>
              <span>{about}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
