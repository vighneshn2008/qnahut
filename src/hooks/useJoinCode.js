import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { fetchServerInfo } from '../utils/sync.js';

/** This server's address as other devices on the network see it. */
export function useShareOrigin() {
  const [origin, setOrigin] = useState(() => window.location.origin);

  useEffect(() => {
    let active = true;
    async function look() {
      const data = await fetchServerInfo();
      if (!active || !data?.host) return;
      const port = window.location.port ? `:${window.location.port}` : '';
      setOrigin(`${window.location.protocol}//${data.host}${port}`);
    }
    look();
    // The address changes when the computer moves to another network.
    const timer = window.setInterval(look, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return origin;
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
  const base = `${useShareOrigin()}/join?quiz=${encodeURIComponent(quizId)}`;
  const link = code ? `${base}#code=${encodeURIComponent(code)}` : base;
  return { link, qr: useQrCode(link) };
}
