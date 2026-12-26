import { useShareAddress } from '../../hooks/useJoinCode.js';

/** Why a phone may not get through, in the order worth checking. */
export default function NetworkHint() {
  const { origin } = useShareAddress();
  const isAlone = /\/\/(127\.|localhost)/.test(origin);
  if (isAlone) {
    return (
      <p role="alert" className="network-hint is-alone">
        This computer isn’t on a network. Connect it to the Wi-Fi the phones use, or turn on its
        hotspot.
      </p>
    );
  }
  return (
    <p className="network-hint">
      Can’t connect? Use the same Wi-Fi as this computer, and choose Allow if a firewall asks about
      QNAHUT.
    </p>
  );
}
