import { useEffect, useState } from 'react';
import { desktop } from '../../utils/files.js';
import Button from '../common/Button.jsx';

/** Offers a newer version in the desktop app. Says nothing when there is none. */
export default function UpdateNotice() {
  const [update, setUpdate] = useState({ state: 'none' });

  useEffect(() => {
    if (!desktop) return undefined;
    desktop.updateStatus().then(setUpdate);
    return desktop.onUpdate(setUpdate);
  }, []);

  const { state, version, percent } = update;
  if (state === 'none') return null;
  if (state === 'downloading') {
    return (
      <p className="update-notice" role="status">
        Downloading QNAHUT {version}: {percent}%
      </p>
    );
  }
  if (state === 'ready') {
    return (
      <p className="update-notice" role="status">
        QNAHUT {version} is ready.
        <Button onClick={() => desktop.installUpdate()}>Restart and update</Button>
      </p>
    );
  }
  return (
    <p className="update-notice" role="status">
      {state === 'failed' ? 'The download stopped.' : `QNAHUT ${version} is out.`}
      <Button onClick={() => desktop.downloadUpdate()}>
        {state === 'failed' ? 'Try again' : 'Update'}
      </Button>
    </p>
  );
}
