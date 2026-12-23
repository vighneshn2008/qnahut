import { useRef, useState } from 'react';
import { Download, Palette, Upload, X } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useDocument } from '../../context/DocumentContext.jsx';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';
import Panel from '../common/Panel.jsx';
import ThemeDialog from '../common/ThemeDialog.jsx';

export default function SettingsPanel({ onClose }) {
  const { quiz, updateMeta } = useQuiz();
  const { entry, save, saving } = useDocument();
  const { theme } = useTheme();
  const logoInputRef = useRef(null);
  const [themeOpen, setThemeOpen] = useState(false);

  async function handleLogoFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => updateMeta({ logoDataUrl: reader.result });
    reader.readAsDataURL(file);
  }

  if (themeOpen) return <ThemeDialog onClose={() => setThemeOpen(false)} />;

  return (
    <Modal title="Quiz settings" onClose={onClose} width={560}>
      <div className="stack gap-md">
        <Panel title="Look">
          <Button icon={Palette} onClick={() => setThemeOpen(true)}>
            {theme.name}. Change it
          </Button>
        </Panel>

        <Panel title="Quiz logo">
          <div className="row gap-sm">
            {quiz.logoDataUrl && (
              <img
                src={quiz.logoDataUrl}
                alt="Quiz logo"
                style={{
                  width: 40,
                  height: 40,
                  objectFit: 'contain',
                  borderRadius: 8,
                  border: '1px solid var(--color-border)',
                }}
              />
            )}
            <Button variant="ghost" icon={Upload} onClick={() => logoInputRef.current?.click()}>
              {quiz.logoDataUrl ? 'Replace logo' : 'Upload logo'}
            </Button>
            {quiz.logoDataUrl && (
              <Button
                variant="ghost"
                className="btn-icon"
                onClick={() => updateMeta({ logoDataUrl: null })}
                aria-label="Remove logo"
              >
                <X size={16} />
              </Button>
            )}
          </div>
          <div className="row gap-sm" style={{ marginTop: 8 }}>
            <input
              className="input"
              type="url"
              value={
                typeof quiz.logoDataUrl === 'string' && /^https?:\/\//i.test(quiz.logoDataUrl)
                  ? quiz.logoDataUrl
                  : ''
              }
              onChange={(e) => updateMeta({ logoDataUrl: e.target.value.trim() || null })}
              placeholder="Or paste logo image URL"
              style={{ flex: 1 }}
            />
          </div>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoFile}
            style={{ display: 'none' }}
          />
        </Panel>

        <Panel title="File">
          <p style={{ fontSize: 14, marginBottom: 10 }}>
            {entry?.file
              ? `Saved in ${entry.file.path || entry.file.name}`
              : 'This quiz has no file of its own yet.'}
          </p>
          <Button icon={Download} onClick={() => save({ as: true })} disabled={saving}>
            Save a copy as…
          </Button>
        </Panel>
      </div>
    </Modal>
  );
}
