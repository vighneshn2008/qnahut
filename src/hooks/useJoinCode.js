import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { fetchServerInfo } from '../utils/sync.js';

/** An address without its http://, as people type it. */
export const bare = (link) => link.replace(/^https?:\/\//, '');

/**
 * This server as other devices on the network see it: the `origin` for links and QR
 * codes, and the `name` people can type instead (qnahut.local), if it has one.
 */
export function useShareAddress() {
  const [origin, setOrigin] = useState(() => window.location.origin);
  const [name, setName] = useState(null);

  useEffect(() => {
    let active = true;
    async function look() {
      const data = await fetchServerInfo();
      if (!active || !data?.host) return;
      const port = window.location.port ? `:${window.location.port}` : '';
      setOrigin(`${window.location.protocol}//${data.host}${port}`);
      setName(data.name || null);
    }
    look();
    // The address changes when the computer moves to another network.
    const timer = window.setInterval(look, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return { origin, name };
}

/** A QR picture for `text`, or an empty string until it is drawn. */
export function useQrCode(text, width = 480) {
  const [qr, setQr] = useState('');

  useEffect(() => {
    if (!text) return undefined;
    let active = true;
    QRCode.toDataURL(text, {
      width,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .catch(() => '')
      .then((dataUrl) => {
        if (active) setQr(dataUrl);
      });
    return () => {
      active = false;
    };
  }, [text, width]);

  return qr;
}

/**
 * The link teams open to join this quiz, with its QR code. With a team's `code`
 * scanning is enough; it sits after '#', so it is never sent in a request.
 */
export function useJoinCode(quizId, code) {
  const { origin, name } = useShareAddress();
  const base = `${origin}/join?quiz=${encodeURIComponent(quizId)}`;
  const link = code ? `${base}#code=${encodeURIComponent(code)}` : base;
  return { origin, name, qr: useQrCode(link) };
}
