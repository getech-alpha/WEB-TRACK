import { useEffect, useRef, useState } from 'react';
import './PropetaBot.css';

const EKSENA = [
  { pose: 'kaway', text: "God bless you po. How's your blessed day been so far?" },
  { pose: 'baston', text: "Let's make it a blessed day. Let's do the Gospel!" },
  { pose: 'puso', text: 'Keep working hard - Heavenly Father and Heavenly Mother are walking with you.' },
];

const LITAW = 6000;
const PAHINGA = 2000;
const WALANG_GALAW = 3000;
const GALAW = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

export default function PropetaBot({ theme = 'light' }) {
  const [index, setIndex] = useState(0);
  const [bukas, setBukas] = useState(true);
  const [kita, setKita] = useState(true);
  const indexRef = useRef(0);
  const { pose, text } = EKSENA[index];

  useEffect(() => {
    let timer;

    function itago() {
      setKita(false);
      timer = setTimeout(ipakita, PAHINGA);
    }

    function ipakita() {
      const next = (indexRef.current + 1) % EKSENA.length;
      indexRef.current = next;
      setIndex(next);
      setKita(true);
      timer = setTimeout(itago, LITAW);
    }

    function mayGumagalaw() {
      clearTimeout(timer);
      setKita(false);
      timer = setTimeout(ipakita, WALANG_GALAW);
    }

    timer = setTimeout(itago, LITAW);
    GALAW.forEach((e) =>
      window.addEventListener(e, mayGumagalaw, { capture: true, passive: true })
    );

    return () => {
      clearTimeout(timer);
      GALAW.forEach((e) =>
        window.removeEventListener(e, mayGumagalaw, { capture: true })
      );
    };
  }, []);

  useEffect(() => {
    EKSENA.forEach((e) => {
      const img = new Image();
      img.src = `/icons/propeta/${e.pose}-${theme}.png`;
    });
  }, [theme]);

  const safeTheme = theme === 'dark' ? 'dark' : 'light';

  return (
    <div className={`propeta propeta--${safeTheme}`}>
      {bukas && kita && (
        <div className="propeta-ulap" role="status">
          <svg viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M40 22C48 4 82 0 100 13C118 0 156 4 162 23C188 22 204 48 188 63C202 84 180 106 156 99C146 120 112 122 98 108C80 122 46 118 40 99C14 106 -4 82 12 64C-4 46 14 20 40 22Z" />
          </svg>
          <p>{text}</p>
        </div>
      )}
      <button
        type="button"
        onClick={() => setBukas((b) => !b)}
        aria-expanded={bukas}
        aria-label={bukas ? 'Itago ang mensahe ng Propeta Bot' : 'Ipakita ang mensahe ng Propeta Bot'}
      >
        <img
          key={`${index}-${safeTheme}`}
          src={`/icons/propeta/${pose}-${safeTheme}.png`}
          alt="Propeta Bot"
        />
      </button>
    </div>
  );
}