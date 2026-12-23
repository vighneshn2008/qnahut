import { PopTitle } from '../src/components/common/Pop.jsx';
import film from './film/tour.mp4';
import poster from './film/tour.jpg';

/** The whole quiz in one film. Nothing loads but its picture until somebody presses play. */
export default function Film() {
  return (
    <section className="site-band site-film" id="watch" aria-labelledby="watch-title">
      <PopTitle id="watch-title">Watch a whole quiz in 4 minutes</PopTitle>
      <video
        controls
        playsInline
        preload="none"
        poster={poster}
        width={1920}
        height={1080}
        aria-label="A tour of QNAHUT, with a spoken guide and subtitles"
      >
        <source src={film} type="video/mp4" />
      </video>
    </section>
  );
}
