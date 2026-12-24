import { Volume2, VolumeX } from 'lucide-react';

/** Turns the sound of a page on or off. While it is off, `isWordy` also says so in words. */
export default function SoundButton({ isOn, onChange, isWordy = false }) {
  const label = `Turn sound ${isOn ? 'off' : 'on'}`;
  const Icon = isOn ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      className="sound-button"
      aria-label={label}
      title={label}
      onClick={() => onChange(!isOn)}
    >
      <Icon size={19} aria-hidden="true" />
      {isWordy && !isOn && <span>{label}</span>}
    </button>
  );
}
