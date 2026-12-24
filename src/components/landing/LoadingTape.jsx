import { useEffect } from 'react';
import { loadMarker } from './story.js';

/** A strip of duct tape, pulled out while the studio behind the page still loads. */
export default function LoadingTape() {
  // The pen for the words on the tape comes in the meantime.
  useEffect(() => {
    loadMarker();
  }, []);

  return (
    <div className="loading-tape" aria-hidden="true">
      <i />
      <b />
    </div>
  );
}
