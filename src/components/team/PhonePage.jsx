import { PoweredBy } from '../common/Brand.jsx';

/** A page on a team's phone: the set at the top, what to do below it, our line at the foot. */
export default function PhonePage({ className = '', set, foot, children }) {
  return (
    <main className={`phone ${className}`}>
      {set && <header className="phone-top">{set}</header>}
      {children}
      <footer className="phone-foot">
        {foot}
        <PoweredBy />
      </footer>
    </main>
  );
}
