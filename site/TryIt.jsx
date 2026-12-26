import { Play } from 'lucide-react';
import { PopTitle } from '../src/components/common/Pop.jsx';
import screens from './try/six-screens.webp';

/** Leads to the page where a visitor plays on all six screens at once. */
export default function TryIt() {
  return (
    <section className="site-band" id="play" aria-labelledby="play-title">
      <PopTitle id="play-title">Try it on the web</PopTitle>
      <p>
        There’s nothing to download. The big screen, three team phones, your laptop and the remote
        are all on one page: press a buzzer on one and watch the others.
      </p>
      <a className="site-try-open" href="./try.html">
        <img
          src={screens}
          alt="Six screens of one quiz: Monsoon Crew has buzzed first on the big screen, on the phones, on the desk and on the remote"
          width={1600}
          height={900}
          loading="lazy"
        />
        <span className="btn btn-primary btn-big">
          <Play size={20} aria-hidden="true" /> Try it now
        </span>
      </a>
    </section>
  );
}
