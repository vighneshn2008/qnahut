import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useQuiz } from '../../context/QuizContext.jsx';
import { useJoinCode, useQrCode, useShareOrigin } from '../../hooks/useJoinCode.js';
import { getHostKey } from '../../utils/sync.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';

export default function SharePanel({ onClose }) {
  const { quiz } = useQuiz();
  const join = useJoinCode(quiz.id);
  const origin = useShareOrigin();

  // With a password the phone signs in itself. Without one (the demo) the link
  // carries the host key, after '#' so it is never sent in a request.
  const needsPassword = Boolean(quiz.hostPassword);
  const hostKey = needsPassword ? '' : `#key=${getHostKey(quiz.id) || ''}`;
  const remoteLink = `${origin}/remote?quiz=${encodeURIComponent(quiz.id)}${hostKey}`;
  const remoteQr = useQrCode(remoteLink);

  return (
    <Modal title="Invite" onClose={onClose} width={820}>
      <div className="invite-grid">
        <ShareCard title="Teams join here" qr={join.qr} link={join.link}>
          Each team scans this, then types its own code.
        </ShareCard>
        <ShareCard title="Your phone as a remote" qr={remoteQr} link={remoteLink}>
          {needsPassword
            ? 'Only for you: next, timer and big screen. It asks for the host password.'
            : 'Only for you. This quiz has no password, so anyone who scans this can control it.'}
        </ShareCard>
      </div>

      <h3 className="card-title" style={{ margin: '24px 0 10px' }}>
        Team codes
      </h3>
      <ul className="code-list">
        {quiz.teams.map((team) => (
          <li key={team.id}>
            <span>{team.name}</span>
            <strong>{team.code}</strong>
          </li>
        ))}
      </ul>
      <p style={{ marginTop: 18, fontSize: 14 }}>
        Phones can’t connect? Choose Allow if your firewall or antivirus asks about QNAHUT, and put
        the phones on the same network.
      </p>
    </Modal>
  );
}

function ShareCard({ title, qr, link, children }) {
  const linkRef = useRef(null);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // The clipboard API is missing on plain-http LAN addresses.
      linkRef.current?.select();
      if (!document.execCommand('copy')) return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <section className="invite-card">
      <h3>{title}</h3>
      {qr ? <img src={qr} alt={`QR code: ${title}`} /> : <div className="invite-wait" />}
      <p>{children}</p>
      <div className="row gap-xs">
        <input
          ref={linkRef}
          className="input"
          readOnly
          value={link}
          aria-label={`Link: ${title}`}
        />
        <Button variant="ghost" className="btn-icon" onClick={handleCopy} aria-label="Copy link">
          {copied ? <Check size={18} /> : <Copy size={18} />}
        </Button>
      </div>
    </section>
  );
}
