import { useState } from 'react';
import { Download, Palette } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useDocument } from '../../context/DocumentContext.jsx';
import Modal from '../common/Modal.jsx';
import Button from '../common/Button.jsx';
import LogoField from '../common/LogoField.jsx';
import Panel from '../common/Panel.jsx';
import ThemeDialog from '../common/ThemeDialog.jsx';

export default function SettingsPanel({ onClose }) {
  const { quiz, updateMeta } = useQuiz();
  const { entry, save, saving } = useDocument();
  const { theme } = useTheme();
  const [themeOpen, setThemeOpen] = useState(false);

  if (themeOpen) return <ThemeDialog onClose={() => setThemeOpen(false)} />;

  return (
    <Modal title="Quiz settings" onClose={onClose} width={560}>
      <div className="stack gap-md">
        <Panel title="Look">
          <Button icon={Palette} onClick={() => setThemeOpen(true)}>
            Theme: {theme.name}
          </Button>
        </Panel>

        <Panel title="Quiz logo">
          <LogoField
            logo={quiz.logoDataUrl}
            onChange={(logoDataUrl) => updateMeta({ logoDataUrl })}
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
