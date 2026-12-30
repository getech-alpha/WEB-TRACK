import { useEffect, useState } from 'react';
import './PropetaBot.css';

const EKSENA = [
  { pose: 'kaway', text: "God bless you po. How's your blessed day been so far?" },
  { pose: 'baston', text: "Let's make it a blessed day. Let's do the Gospel!" },
  { pose: 'puso', text: 'Keep working hard - Heavenly Father and Heavenly Mother are walking with you.' },
];

const LITAW = 6000;      // gaano katagal nakikita ang bubble
const PAHINGA = 2000;    // gaano katagal nakatago bago ang susunod
const WALANG_GALAW = 3000; // hintay matapos huling gumalaw ang gumagamit
const GALAW = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

export default function PropetaBot({ theme = 'light' }) {
  const safeTheme = theme === 'dark' ? 'dark' : 'light';
  const [index, setIndex] = useState(0);
  const [bukas, setBukas] = useState(true);
  const [kita, setKita] = useState(true);
  const [naalis, setNaalis] = useState(false);

  const { pose, text } = EKSENA[index];
  const larawan = `/icons/propeta/${pose}-anim-${safeTheme}.webp`;

  useEffect(() => {
    if (naalis) return;

    let timer;

    function itago() {
      setKita(false);
      timer = setTimeout(ipakita, PAHINGA);
    }

    function ipakita() {
      setIndex((i) => (i + 1) % EKSENA.length);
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
  }, [naalis]);

  useEffect(() => {
    if (naalis) return;
    EKSENA.forEach((e) => {
      const img = new Image();
      img.src = `/icons/propeta/${e.pose}-anim-${safeTheme}.webp`;
    });
  }, [safeTheme, naalis]);

  if (naalis) return null;

  const showBubble = bukas && kita;

  return (
    <div className={`propeta propeta--${safeTheme}`}>
      {showBubble && (
        <div className="propeta-ulap" role="status">
          <svg viewBox="0 0 200 120" preserveAspectRatio="none" aria-hidden="true">
            <path d="M40 22C48 4 82 0 100 13C118 0 156 4 162 23C188 22 204 48 188 63C202 84 180 106 156 99C146 120 112 122 98 108C80 122 46 118 40 99C14 106 -4 82 12 64C-4 46 14 20 40 22Z" />
          </svg>
          <p>{text}</p>
        </div>
      )}

      <div className="propeta-avatar-wrap">
        <button
          type="button"
          className="propeta-close"
          onClick={() => {
            setKita(false);
            setNaalis(true);
          }}
          aria-label="Isara ang Propeta Bot"
          title="Isara"
        >
          ×
        </button>

        <button
          type="button"
          className="propeta-avatar-btn"
          onClick={() => setBukas((b) => !b)}
          aria-expanded={showBubble}
          aria-label={
            showBubble
              ? 'Itago ang mensahe ng Propeta Bot'
              : 'Ipakita ang mensahe ng Propeta Bot'
          }
        >
          <img key={`${index}-${safeTheme}`} src={larawan} alt="Propeta Bot" />
        </button>
      </div>
    </div>
  );
}