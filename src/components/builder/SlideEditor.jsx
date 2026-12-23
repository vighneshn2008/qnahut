import { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { presetAnswer } from '../../live/presets.js';
import { readFileAsDataUrl } from '../common/MediaUpload.jsx';
import ItemSettings from './ItemSettings.jsx';
import { PreviewControls, PreviewFrame, usePreview } from './PreviewFrame.jsx';
import Slide from './Slide.jsx';
import { hasMedia, itemProblem } from './itemKinds.js';

const SAVE_DELAY_MS = 400;

/** Typing shows at once and is saved a moment later, or on leaving the slide. */
function useAutosave(item, defaultTimer, onUpdate) {
  const [form, setForm] = useState(item);
  const unsavedRef = useRef(null);
  const timeoutRef = useRef(0);
  const saveRef = useRef(null);
  saveRef.current = () => {
    window.clearTimeout(timeoutRef.current);
    const fields = unsavedRef.current;
    if (!fields) return;
    unsavedRef.current = null;
    if ('timer' in fields) {
      fields.timer = fields.timer > 0 ? Math.round(fields.timer) : defaultTimer;
    }
    if ('data' in fields && fields.data) {
      fields.answer = presetAnswer({ ...item, ...form, ...fields });
    }
    onUpdate(item.id, fields);
  };

  useEffect(() => () => saveRef.current(), []);

  const patch = useCallback((fields) => {
    setForm((now) => ({ ...now, ...fields }));
    unsavedRef.current = { ...unsavedRef.current, ...fields };
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => saveRef.current(), SAVE_DELAY_MS);
  }, []);

  return [form, patch];
}

export default function SlideEditor({ item, number, modes, onUpdate, onUpdateAll, actions }) {
  const [form, patch] = useAutosave(item, modes.defaultTimer, onUpdate);
  const preview = usePreview(item);
  const [dropping, setDropping] = useState(false);
  const problem = itemProblem(form);
  const takesFiles = form.type === 'text' || hasMedia(form.type);

  async function addFile(file) {
    const kind = file?.type.split('/')[0];
    if (kind !== 'image' && kind !== 'video') return;
    const fits = hasMedia(form.type) && form.type.startsWith(kind);
    if (form.isSlide && !fits) return;
    const mediaData = await readFileAsDataUrl(file);
    patch({ ...(!fits && { type: kind }), mediaData, mediaLabel: file.name });
  }

  function handleDrop(event) {
    if (!takesFiles || !event.dataTransfer.files.length) return;
    event.preventDefault();
    setDropping(false);
    addFile(event.dataTransfer.files[0]);
  }

  return (
    <>
      <section className="builder-main" aria-label="Slide">
        <div
          className={`canvas ${dropping ? 'is-dropping' : ''}`}
          onDragOver={(event) => {
            if (!takesFiles || !event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            setDropping(true);
          }}
          onDragLeave={() => setDropping(false)}
          onDrop={handleDrop}
        >
          <Slide
            item={form}
            number={number}
            onChange={patch}
            media={!form.mediaData && <PickFile type={form.type} onFile={addFile} />}
            frame={
              form.type === 'html' &&
              (form.preset || form.htmlContent.trim()) && (
                // The saved question, so the page isn't rebuilt on every key.
                <PreviewFrame item={item} preview={preview} />
              )
            }
          />
        </div>
        {form.type === 'html' && <PreviewControls preview={preview} />}
        <div className="builder-bar">
          <p role="status">{problem || 'Saved'}</p>
          {actions}
        </div>
      </section>
      <aside className="builder-settings" aria-label="Settings">
        <ItemSettings form={form} patch={patch} modes={modes} onUpdateAll={onUpdateAll} />
      </aside>
    </>
  );
}

function PickFile({ type, onFile }) {
  const isVideo = type.startsWith('video');
  return (
    <label className="slide-media is-empty is-picker">
      <ImagePlus aria-hidden="true" />
      <span>Click to choose a {isVideo ? 'video' : 'picture'}, or drop it here</span>
      <input
        type="file"
        accept={isVideo ? 'video/*' : 'image/*'}
        onChange={(event) => {
          onFile(event.target.files[0]);
          event.target.value = '';
        }}
      />
    </label>
  );
}
