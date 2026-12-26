import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Smartphone, Star } from 'lucide-react';
import logo from '../public/logo.png';
import { Pop, PopTitle } from '../src/components/common/Pop.jsx';
import SoundButton from '../src/components/common/SoundButton.jsx';
import Story from '../src/components/landing/Story.jsx';
import { DEFAULT_THEME, FONT_SETS } from '../src/data/defaultTheme.js';
import { usePageColour } from '../src/hooks/usePageColour.js';
import { switchSound, wakeSound } from '../src/utils/sound.js';
import { themeToCssVars } from '../src/utils/theme.js';
import CodeZone from './code/CodeZone.jsx';
import Downloads from './Downloads.jsx';
import Film from './Film.jsx';
import FromSlides from './FromSlides.jsx';
import HardwareBuzzer from './HardwareBuzzer.jsx';
import OwnQuestion from './OwnQuestion.jsx';
import OwnTheme, { OWN_THEME } from './OwnTheme.jsx';
import Shot from './Shot.jsx';
import TryIt from './TryIt.jsx';
import screens from './try/six-screens.webp';

const REPO = 'https://github.com/vighneshn2008/qnahut';

// The story above says what each does; these only show it.
const PICTURES = [
  [
    'question',
    'A picture question on the projector',
    'A picture question about a palace, with three teams at their desks below it',
  ],
  [
    'buzzed',
    'The moment somebody buzzes',
    'Lightning and flames around two players of Monsoon Crew, next to the words Buzzed first',
  ],
  [
    'scores',
    'The podiums between questions',
    'Three teams on pillars of different heights, with the leaders cheering at the top in a rain of confetti',
  ],
  [
    'desk',
    'Your desk',
    'The quiz master’s desk, with a bar of slides, the current question, the order of buzzes and the scores',
  ],
  [
    'phone-first',
    'A team’s phone',
    'A team’s phone after pressing first: two players cheer above a large round button that says 1st',
  ],
];

const STEPS = [
  ['Install', 'QNAHUT goes on the one computer that runs the quiz. It’s free, with no account.'],
  ['Write', 'Add your questions like slides, or open the India demo quiz and look around.'],
  ['Plug in', 'Connect a projector or TV. The big screen fills it by itself.'],
  ['Call them up', 'Each team scans its own code, and its phone is a buzzer.'],
];

const QUESTIONS = [
  [
    'Does it need the internet?',
    <>Not during the quiz. The phones and the computer only need the same Wi-Fi, or a hotspot.</>,
  ],
  [
    'Do teams install anything?',
    <>No. They scan a code with the camera and the buzzer opens in their browser.</>,
  ],
  [
    'What if a phone loses its connection?',
    <>It connects again by itself, and the team is back where it was with its points.</>,
  ],
  [
    'What if two teams buzz at the same time?',
    <>
      There is always one first team: the one whose buzz reaches the quiz computer first. The other
      buzzers lock straight away.
    </>,
  ],
  [
    'Can I turn the effects off?',
    <>
      Yes. Fire, smoke, confetti and seven more each have their own switch, under{' '}
      <strong>Theme</strong>. With <strong>Movement</strong> set to Calm, nothing goes off at all.
    </>,
  ],
  [
    'Why does my computer warn me about QNAHUT?',
    <>
      It isn’t signed with a paid certificate. On Windows, choose <strong>More info</strong>, then{' '}
      <strong>Run anyway</strong>. On a Mac, open <strong>System Settings</strong>, then{' '}
      <strong>Privacy &amp; Security</strong>, and choose <strong>Open Anyway</strong>. All the code
      is <a href={REPO}>open to read</a>.
    </>,
  ],
  [
    'Does it run on a Mac?',
    <>
      Yes, on both Intel and Apple chips. On Linux you can run it from the{' '}
      <a href={`${REPO}#readme`}>source code</a>. Teams can use any phone.
    </>,
  ],
];

const isPhone = () => window.matchMedia('(pointer: coarse) and (max-width: 860px)').matches;

export default function Site() {
  const [theme, setTheme] = useState(DEFAULT_THEME);
  // There are pictures of every ready-made theme; a visitor's own keeps the last of them.
  const [pictures, setPictures] = useState(DEFAULT_THEME.name);
  const [font, setFont] = useState(FONT_SETS[0]);
  // Someone on a phone is here to join. Someone at a computer is here to host.
  const [joinFirst] = useState(isPhone);
  const [isPastTour, setPastTour] = useState(false);
  // The 3D stage behind the page, once it is up. Null on a device that can't show it.
  const [studio, setStudio] = useState(null);
  // Null until the visitor turns the sound on or off, or presses a buzzer.
  const [sound, setSound] = useState(null);
  const bodyRef = useRef(null);
  const cssVars = useMemo(() => themeToCssVars(theme), [theme]);
  usePageColour(theme);

  // The bar floats over the 3D stage, but needs a ground over plain text.
  useEffect(() => {
    const isUnderBar = (part) => {
      const { top, bottom } = part.getBoundingClientRect();
      return top < 32 && bottom > 64;
    };
    const check = () => {
      const body = bodyRef.current;
      setPastTour(
        body.getBoundingClientRect().top < 64 &&
          ![...body.querySelectorAll('[data-act]')].some(isUnderBar),
      );
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, []);

  // A link such as #watch arrives before the page is built, so the browser can't follow it.
  useEffect(() => {
    const go = () =>
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({
        behavior: 'instant',
      });
    go();
    // The fonts can move everything a little.
    document.fonts.ready.then(go);
  }, []);

  function changeSound(next) {
    switchSound(next);
    if (next) wakeSound(true);
    setSound(next);
  }
  const handlePress = () => sound === null && changeSound(true);

  function changeTheme(next) {
    setTheme(next);
    if (next.name !== OWN_THEME) setPictures(next.name);
  }

  const download = <Downloads key="download" quiet={joinFirst} />;
  const join = (
    <a key="join" className={`btn btn-big ${joinFirst ? 'btn-primary' : ''}`} href="./join.html">
      <Smartphone size={20} aria-hidden="true" /> Join with a code
    </a>
  );
  const star = (
    <a key="star" className="btn btn-big" href={REPO}>
      <Star size={20} aria-hidden="true" />
      <span>
        Star <span className="site-wide">on GitHub</span>
      </span>
    </a>
  );
  const tryIt = (
    <a className="site-try-link" href="./try.html">
      <img src={screens} alt="" width={1600} height={900} />
      <span>
        <strong>Try it on the web</strong>
        <small>without downloading anything</small>
      </span>
      <span className="site-try-go">
        <Play size={22} fill="currentColor" aria-hidden="true" />
      </span>
    </a>
  );
  const actions = joinFirst ? [join, download, star] : [download, star, join];

  return (
    <div className="app-root site" id="top" style={cssVars} data-motion={theme.effects.motion}>
      <header className={`site-bar ${isPastTour ? 'is-solid' : ''}`}>
        <a className="topbar-brand" href="#top">
          <img src={logo} alt="" />
          <span>QNAHUT</span>
        </a>
        <nav aria-label="On this page">
          <a className="site-bar-try" href="./try.html">
            Try it<span> on the web</span>
          </a>
          <a href="#show">The show</a>
          <a href="#start">Get started</a>
          <a href="#customize">Customize</a>
        </nav>
        <SoundButton isOn={sound === true} onChange={changeSound} isWordy />
        <a className="site-bar-join" href="./join.html" aria-label="Join with a code">
          Join<span> with a code</span>
        </a>
      </header>

      <Story
        font={font}
        setFont={setFont}
        theme={theme}
        setTheme={changeTheme}
        actions={actions}
        logo={logo}
        onStudio={setStudio}
        isLoud={sound === true}
        Picture={Shot}
        pictures={pictures}
      >
        <div className="site-body" ref={bodyRef}>
          <Film />
          <TryIt studio={studio} onPress={handlePress} />
          <Show pictures={pictures} />
          <Steps />
          <FromSlides />
          <CodeZone>
            <OwnQuestion theme={theme} />
            <OwnTheme theme={theme} setTheme={changeTheme} font={font} setFont={setFont} />
            <HardwareBuzzer onPress={handlePress} />
          </CodeZone>
          <Faq />
          <Finale>
            {actions}
            {tryIt}
          </Finale>
        </div>
      </Story>
    </div>
  );
}

/** Leans the picture under the pointer towards it. */
function lean({ target, clientX, clientY, pointerType }) {
  const picture = target.closest('li');
  if (!picture || pointerType !== 'mouse') return;
  const { left, top, width, height } = picture.getBoundingClientRect();
  picture.style.setProperty('--lean-x', ((clientX - left) / width - 0.5).toFixed(3));
  picture.style.setProperty('--lean-y', ((clientY - top) / height - 0.5).toFixed(3));
}
function straighten({ target }) {
  target.closest('li')?.style.removeProperty('--lean-x');
  target.closest('li')?.style.removeProperty('--lean-y');
}

function Show({ pictures }) {
  return (
    <section className="site-band site-show" id="show" aria-labelledby="show-title">
      <PopTitle id="show-title">What it looks like on the night</PopTitle>
      <ul className="site-pictures" onPointerMove={lean} onPointerOut={straighten}>
        {PICTURES.map(([name, title, alt]) => (
          <Pop as="li" key={name} className={`is-${name}`} inset={28}>
            <Shot
              name={name}
              themeName={pictures}
              alt={alt}
              {...(name === 'phone-first' && { width: 430, height: 900 })}
            />
            <h3>{title}</h3>
          </Pop>
        ))}
      </ul>
    </section>
  );
}

function Steps() {
  return (
    <section className="site-band site-steps" id="start" aria-labelledby="start-title">
      <PopTitle id="start-title">Four steps to the first question</PopTitle>
      <ol>
        {STEPS.map(([title, text], index) => (
          <Pop
            as="li"
            key={title}
            turn={index * 3}
            style={{ '--done': `${((index + 1) / STEPS.length) * 100}%` }}
          >
            <span className="step-button" aria-hidden="true">
              <span>{index + 1}</span>
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </Pop>
        ))}
      </ol>
    </section>
  );
}

function Faq() {
  return (
    <section className="site-band site-faq" aria-labelledby="faq-title">
      <PopTitle id="faq-title">FAQ</PopTitle>
      <div>
        {QUESTIONS.map(([title, answer]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Finale({ children }) {
  return (
    <footer className="site-finale" data-act="finale">
      <PopTitle>The stage is yours!</PopTitle>
      <div className="landing-actions">{children}</div>
      <p>
        QNAHUT is free and open source. <a href={REPO}>Code</a>
        <a href={`${REPO}/releases`}>All versions</a>
        <a href={`${REPO}/issues`}>Report a problem</a>
      </p>
    </footer>
  );
}
