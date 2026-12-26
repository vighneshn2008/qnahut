import { useEffect, useRef, useState } from 'react';
import { ArrowRight, QrCode, X } from 'lucide-react';
import logo from '../../public/logo.png';
import Button from '../../src/components/common/Button.jsx';
import { DEFAULT_THEME } from '../../src/data/defaultTheme.js';
import { usePageColour } from '../../src/hooks/usePageColour.js';
import { readCard } from '../../src/utils/joinPage.js';
import { themeToCssVars } from '../../src/utils/theme.js';
import { joinLink, scannedLink } from './joinLink.js';

const LOOK_EVERY = 160;
const WIDEST = 640;
const ADDRESS_KEY = 'qnahut:quiz-address';

const NO_CAMERA = 'The camera didn’t open. Allow it in your browser, or type the code.';
const cssVars = themeToCssVars(DEFAULT_THEME);
const canScan = Boolean(navigator.mediaDevices?.getUserMedia);

function lastAddress() {
  try {
    return window.localStorage.getItem(ADDRESS_KEY) || '';
  } catch {
    return '';
  }
}

function rememberAddress(address) {
  try {
    window.localStorage.setItem(ADDRESS_KEY, address);
  } catch {
    // Then it is typed again next time.
  }
}

/**
 * Where the QR code on a table card leads. The card says which team it is; the address of
 * the laptop changes with every Wi-Fi, so this asks for it and then opens the quiz there.
 */
export default function JoinPage() {
  const [card, setCard] = useState(() => readCard(window.location.href));
  const [isScanning, setScanning] = useState(false);
  const [code, setCode] = useState('');
  const [address, setAddress] = useState(lastAddress);
  const [problem, setProblem] = useState('');
  usePageColour(DEFAULT_THEME);

  // Another card scanned in this tab only changes what comes after '#'.
  useEffect(() => {
    const handleChange = () => setCard(readCard(window.location.href));
    window.addEventListener('hashchange', handleChange);
    return () => window.removeEventListener('hashchange', handleChange);
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const link = joinLink(address, card?.code || code);
    if (!link) {
      setProblem(
        'That isn’t an address on this Wi-Fi. It looks like qnahut.local or 192.168.1.20.',
      );
      return;
    }
    rememberAddress(address.trim());
    window.location.href = link;
  }

  function stopScanning(message = '') {
    setProblem(message);
    setScanning(false);
  }

  return (
    <div className="app-root join-page" style={cssVars}>
      <a className="topbar-brand" href="./">
        <img src={logo} alt="" />
        <span>QNAHUT</span>
      </a>
      <main>
        {isScanning ? (
          <Scanner
            onType={stopScanning}
            onCard={(found) => {
              setCard(found);
              stopScanning();
            }}
          />
        ) : (
          <form onSubmit={handleSubmit}>
            {card ? (
              <>
                <p className="join-hello">You’re playing as</p>
                <h1>{card.team || `Team ${card.code}`}</h1>
              </>
            ) : (
              <>
                <h1>Join the quiz</h1>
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
                  autoFocus
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </>
            )}
            <label className="label" htmlFor="join-address">
              Quiz address
            </label>
            <input
              id="join-address"
              className="input"
              inputMode="decimal"
              autoComplete="off"
              autoCapitalize="none"
              placeholder="qnahut.local"
              aria-describedby="join-help"
              required
              autoFocus={Boolean(card)}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
            <p id="join-help">
              The quiz master has it, and so does the big screen while it shows the join code. Use
              the same Wi-Fi as the quiz.
            </p>
            {problem && (
              <p role="alert" className="form-error">
                {problem}
              </p>
            )}
            <Button variant="primary" className="btn-big" type="submit" block>
              Take your seat <ArrowRight size={20} aria-hidden="true" />
            </Button>
            {card ? (
              <Button variant="ghost" type="button" block onClick={() => setCard(null)}>
                That’s not my team
              </Button>
            ) : (
              canScan && (
                <Button icon={QrCode} type="button" block onClick={() => setScanning(true)}>
                  Scan a code instead
                </Button>
              )
            )}
          </form>
        )}
      </main>
    </div>
  );
}

/** Opens the camera at once and follows the first quiz code it sees. */
function Scanner({ onType, onCard }) {
  const videoRef = useRef(null);
  const [isStranger, setStranger] = useState(false);
  const typeRef = useRef(onType);
  typeRef.current = onType;
  const cardRef = useRef(onCard);
  cardRef.current = onCard;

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
      // A code on the big screen leads straight there; a table card only says which team.
      const card = readCard(found);
      const link = scannedLink(found);
      setStranger(!link && !card);
      if (!link && !card) return;
      window.clearTimeout(timer);
      isOpen = false;
      if (card) cardRef.current(card);
      else window.location.href = link;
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
    <div className="join-scan">
      <h1>Point at your code</h1>
      <div className="join-camera">
        <video ref={videoRef} muted playsInline aria-label="Your camera" />
      </div>
      <p role="status">{isStranger && 'That code isn’t for a QNAHUT quiz.'}</p>
      <Button icon={X} block onClick={() => onType()}>
        Type it instead
      </Button>
    </div>
  );
}
