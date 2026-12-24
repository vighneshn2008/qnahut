import { FolderSearch, Trash2 } from 'lucide-react';
import { desktop } from '../../utils/files.js';
import { timeAgo } from '../../utils/format.js';
import PosterArt from '../common/PosterArt.jsx';

/** A quiz in the list: its poster, its name and when it was last open. */
export default function Poster({ entry, busy, onOpen, onRemove }) {
  const { cover, file, unsaved, savedAt, openedAt } = entry;
  const name = entry.name || 'Untitled quiz';
  const when = openedAt ? timeAgo(openedAt) : 'On this computer';
  return (
    <li className="poster">
      <button type="button" className="poster-open" onClick={onOpen}>
        <PosterArt name={name} cover={cover} />
        <strong>{busy ? 'Opening…' : name}</strong>
        <span>
          {unsaved || !savedAt ? <em>Not saved</em> : when}
          {cover && ` · ${cover.questions} questions, ${cover.teams} teams`}
        </span>
      </button>
      <div className="poster-tools">
        {desktop && file?.path && (
          <button
            type="button"
            onClick={() => desktop.showInFolder(file.path)}
            aria-label={`Show ${name} in its folder`}
            title="Show in folder"
          >
            <FolderSearch size={17} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name} from this list`}
          title="Remove from this list"
        >
          <Trash2 size={17} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
