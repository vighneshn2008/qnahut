import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** This server's address as other devices on the network see it. */
export function useShareOrigin() {
  const [origin, setOrigin] = useState(() => window.location.origin);

  useEffect(() => {
    let active = true;
    fetch('/__qnahut-host')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!active || !data?.host) return;
        const port = window.location.port ? `:${window.location.port}` : '';
        setOrigin(`${window.location.protocol}//${data.host}${port}`);
      })
      .catch(() => {});
    return () => {
      active = false;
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

/** The link teams open to join this quiz, with its QR code. */
export function useJoinCode(quizId) {
  const link = `${useShareOrigin()}/join?quiz=${encodeURIComponent(quizId)}`;
  return { link, qr: useQrCode(link) };
}
