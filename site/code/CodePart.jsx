import { useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useSeen } from '../../src/components/common/Pop.jsx';
import Typed from './Typed.jsx';

/** One of the three parts: a title that types itself, a few words, and what to play with. */
export default function CodePart({ id, title, text, guide, guideName, children }) {
  const ref = useRef(null);
  const isSeen = useSeen(ref, 22);
  return (
    <section className="code-part" id={id} aria-labelledby={`${id}-title`}>
      <header ref={ref}>
        <h2 id={`${id}-title`}>
          <Typed text={title} isOn={isSeen} speed={30} />
        </h2>
        <p>{text}</p>
        <a className="btn" href={guide}>
          {guideName} <ArrowRight size={18} aria-hidden="true" />
        </a>
      </header>
      <div className="code-panes">{children}</div>
    </section>
  );
}
