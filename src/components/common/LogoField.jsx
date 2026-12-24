import { useRef } from 'react';
import { Upload, X } from 'lucide-react';
import Button from './Button.jsx';

const isLink = (logo) => typeof logo === 'string' && /^https?:\/\//i.test(logo);

/** A logo from this computer, or the link of one. `onChange` gets null without one. */
export default function LogoField({ logo, onChange }) {
  const fileRef = useRef(null);

  function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result);
    reader.readAsDataURL(file);
  }

  return (
    <div className="logo-field">
      {logo && <img src={logo} alt="Quiz logo" />}
      <Button type="button" icon={Upload} onClick={() => fileRef.current?.click()}>
        {logo ? 'Replace' : 'Upload'}
      </Button>
      <input
        className="input"
        type="url"
        aria-label="Link to a logo"
        placeholder="Or paste a link to a picture"
        value={isLink(logo) ? logo : ''}
        onChange={(event) => onChange(event.target.value.trim() || null)}
      />
      {logo && (
        <Button
          type="button"
          variant="ghost"
          className="btn-icon"
          icon={X}
          onClick={() => onChange(null)}
          aria-label="Remove logo"
          title="Remove logo"
        />
      )}
      <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} hidden />
    </div>
  );
}
