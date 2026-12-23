import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Keyboard, QrCode } from 'lucide-react';
import Button from '../src/components/common/Button.jsx';
import { joinLink, scannedLink } from './joinLink.js';

const LOOK_EVERY = 160;
const WIDEST = 640;

const NO_CAMERA = 'The camera didn’t open. Allow it in your browser, or type the address and code.';

/** Opens the camera at once and follows the first quiz code it sees. */
export default function JoinDialog({ onClose }) {
  const ref = useRef(null);
  const [isTyping, setTyping] = useState(!navigator.mediaDevices?.getUserMedia);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  function typeInstead(message = '') {
    setProblem(message);
    setTyping(true);
  }

  return (
    <dialog ref={ref} className="ask" aria-labelledby="join-title" onClose={onClose}>
      <h2 id="join-title">{isTyping ? 'Type the code' : 'Scan your team’s code'}</h2>
      {isTyping ? (
        <TypeCode
          problem={problem}
          onScan={navigator.mediaDevices?.getUserMedia && (() => setTyping(false))}
          onClose={onClose}
        />
      ) : (
        <Scanner onType={typeInstead} onClose={onClose} />
      )}
    </dialog>
  );
}

function Scanner({ onType, onClose }) {
  const videoRef = useRef(null);
  const [isStranger, setStranger] = useState(false);
  const typeRef = useRef(onType);
  typeRef.current = onType;

  useEffect(() => {
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });
    let isOpen = true;
    let stream;
    let timer;

    function look(readCode) {
      if (!isOpen) return;
      timer = window.setTimeout(() => look(readCode), LOOK_EVERY);
      if (!video.videoWidth) return;
      const scale = Math.min(1, WIDEST / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
      const found = readCode(data, width, height)?.data;
      if (!found) return;
      const link = scannedLink(found);
      setStranger(!link);
      if (!link) return;
      window.clearTimeout(timer);
      isOpen = false;
      window.location.href = link;
    }

    async function open() {
      const [reader, camera] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }),
      ]);
      stream = camera;
      if (!isOpen) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      look(reader.default);
    }
    open().catch(() => isOpen && typeRef.current(NO_CAMERA));

    return () => {
      isOpen = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <>
      <p>Use the same Wi-Fi as the quiz, and point the camera at the code on the big screen.</p>
      <div className="site-scanner">
        <video ref={videoRef} muted playsInline aria-label="Your camera" />
      </div>
      <p role="status" className="site-scanner-note">
        {isStranger && 'That code isn’t for a QNAHUT quiz on this Wi-Fi.'}
      </p>
      <div className="ask-choices">
        <Button icon={Keyboard} onClick={() => onType()}>
          Type it instead
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </>
  );
}

function TypeCode({ problem, onScan, onClose }) {
  const [address, setAddress] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const link = joinLink(address, code);
    if (link) window.location.href = link;
    else setError('That isn’t a quiz address. It looks like 192.168.1.20:3000.');
  }

  return (
    <>
      <p>
        {problem || 'Use the same Wi-Fi as the quiz. The quiz master can show you both of these.'}
      </p>
      <form className="site-join" onSubmit={handleSubmit}>
        <label className="label" htmlFor="join-address">
          Quiz address
        </label>
        <input
          id="join-address"
          className="input"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="192.168.1.20:3000"
          required
          autoFocus
          value={address}
          onChange={(event) => setAddress(event.target.value)}
        />
        <label className="label" htmlFor="join-code">
          Team code
        </label>
        <input
          id="join-code"
          className="input"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="1234"
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="ask-choices">
          <Button variant="primary" type="submit">
            Join <ArrowRight size={18} aria-hidden="true" />
          </Button>
          {onScan && (
            <Button icon={QrCode} type="button" onClick={onScan}>
              Scan instead
            </Button>
          )}
          <Button variant="ghost" type="button" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
    </>
  );
}
