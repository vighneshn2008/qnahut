import { useRef, useState } from 'react';
import { Camera, ChevronRight, Plus, Trash2, User, Users, X } from 'lucide-react';
import { createTeam, membersOf, PLAYER_KINDS, uniqueTeamCode } from '../../utils/quizFactory.js';
import { squarePhoto } from '../../utils/photo.js';
import Button from './Button.jsx';
import CommitInput from './CommitInput.jsx';

/** About as much as a room can read while the team waves. */
const ABOUT_LENGTH = 500;

/**
 * The list of teams, used in the setup wizard and during the quiz.
 * `onChange(teams)` returns false to refuse a change, such as a code in use.
 */
export default function TeamEditor({ teams, onChange, minimum = 1, showStatus = false, onRemove }) {
  const [photoError, setPhotoError] = useState('');

  function patch(id, fields) {
    return onChange(teams.map((team) => (team.id === id ? { ...team, ...fields } : team)));
  }

  async function handlePhoto(id, file) {
    try {
      setPhotoError('');
      patch(id, { photo: await squarePhoto(file) });
    } catch (error) {
      setPhotoError(error.message);
    }
  }

  function add(kind) {
    const word = kind === 'solo' ? 'Player' : 'Team';
    let number = teams.filter((team) => (team.kind || 'team') === kind).length + 1;
    while (teams.some((team) => team.name === `${word} ${number}`)) number += 1;
    const name = `${word} ${number}`;
    onChange([...teams, { ...createTeam(name, uniqueTeamCode(teams)), kind }]);
  }

  return (
    <div className="stack gap-md">
      <ul className="team-list">
        {teams.map((team) => (
          <TeamRow
            key={team.id}
            team={team}
            showStatus={showStatus}
            canRemove={teams.length > minimum}
            onPatch={(fields) => patch(team.id, fields)}
            onPhoto={(file) => handlePhoto(team.id, file)}
            onRemove={() =>
              onRemove ? onRemove(team) : onChange(teams.filter((other) => other.id !== team.id))
            }
          />
        ))}
      </ul>
      {photoError && (
        <p role="alert" className="form-error">
          {photoError}
        </p>
      )}
      <div className="row gap-sm wrap">
        <Button icon={Plus} onClick={() => add('team')}>
          Add team
        </Button>
        <Button icon={Plus} onClick={() => add('solo')}>
          Add individual
        </Button>
      </div>
    </div>
  );
}

function TeamRow({ team, showStatus, canRemove, onPatch, onPhoto, onRemove }) {
  const photoRef = useRef(null);
  const solo = team.kind === 'solo';
  const Icon = solo ? User : Users;
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <li className="team-row">
      <div className="team-photo">
        <button
          type="button"
          onClick={() => photoRef.current?.click()}
          aria-label={team.photo ? `Change photo of ${team.name}` : `Add photo of ${team.name}`}
          title={team.photo ? 'Change photo' : 'Add photo (optional)'}
        >
          {team.photo ? <img src={team.photo} alt="" /> : <Camera size={20} aria-hidden="true" />}
        </button>
        {team.photo && (
          <button
            type="button"
            className="team-photo-clear"
            onClick={() => onPatch({ photo: null })}
            aria-label={`Remove photo of ${team.name}`}
          >
            <X size={12} aria-hidden="true" />
          </button>
        )}
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onPhoto(file);
          }}
        />
      </div>

      <label className="team-field team-field-name">
        <span className="label">Name</span>
        <CommitInput
          className="input"
          value={team.name}
          onCommit={(name) => (name ? onPatch({ name }) : false)}
        />
      </label>
      <label className="team-field team-field-code">
        <span className="label">Code</span>
        <CommitInput
          className="input"
          value={team.code}
          onCommit={(code) => (code ? onPatch({ code }) : false)}
        />
      </label>
      <label className="team-field team-field-email">
        <span className="label">Email (optional)</span>
        <CommitInput
          className="input"
          type="email"
          value={team.email || ''}
          onCommit={(email) => onPatch({ email })}
        />
      </label>

      <div className="team-row-end">
        {showStatus && (
          <span className={`team-dot ${team.connected ? 'is-on' : ''}`}>
            {team.connected ? 'Joined' : 'Not joined'}
          </span>
        )}
        <Button
          variant="ghost"
          className="btn-icon"
          onClick={() => onPatch({ kind: solo ? 'team' : 'solo' })}
          aria-label={`${team.name} is ${solo ? 'an individual' : 'a team'}. Change`}
          title={solo ? 'Individual. Click for a team' : 'Team. Click for an individual'}
        >
          <Icon size={18} aria-hidden="true" />
        </Button>
        <Button
          variant="ghost"
          className="btn-icon"
          onClick={onRemove}
          disabled={!canRemove}
          aria-label={`Remove ${team.name}`}
        >
          <Trash2 size={17} aria-hidden="true" />
        </Button>
      </div>

      <div className="team-more">
        <div className="team-about">
          <button
            type="button"
            className="team-about-toggle"
            aria-expanded={aboutOpen}
            onClick={() => setAboutOpen((open) => !open)}
          >
            <ChevronRight size={16} aria-hidden="true" />
            About team
            {!aboutOpen && team.about && <span>{team.about}</span>}
          </button>
          {aboutOpen && (
            <CommitInput
              multiline
              autoFocus
              className="textarea"
              rows={4}
              maxLength={ABOUT_LENGTH}
              aria-label={`About ${team.name}`}
              placeholder="A few lines for the big screen when this team is introduced. Leave empty to skip."
              value={team.about || ''}
              onCommit={(about) => onPatch({ about })}
            />
          )}
        </div>
        <div className="team-players" role="group" aria-label={`Players of ${team.name}`}>
          <span className="label">{solo ? 'Player' : 'Players'}</span>
          {membersOf(team).map((kind, i) => (
            <select
              key={i}
              className="select"
              aria-label={`Player ${i + 1}`}
              value={kind}
              onChange={(event) => {
                const members = membersOf({ ...team, kind: 'team' });
                members[i] = event.target.value;
                onPatch({ members });
              }}
            >
              {PLAYER_KINDS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>
    </li>
  );
}
