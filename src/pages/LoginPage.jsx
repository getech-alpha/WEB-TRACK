import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

function WebTrackBrandMark() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 410 100"
      fill="none"
      className="mx-auto h-12 w-auto max-w-full drop-shadow-lg"
      role="img"
      aria-label="WEB TRACK"
    >
      <g
        fill="#5AA2FF"
        transform="translate(6 19) scale(0.1348) translate(-155 -282)"
      >
        <path
          fillRule="evenodd"
          d="M160 282H805L868 397H605L414 742H283L155 512L223 397L160 282ZM223 397L348 623L473 397H223Z"
        />
        <path d="M736 397L805 512L677 742H546L496 652L562 533L612 623L736 397Z" />
      </g>

      <line x1="115" y1="19" x2="115" y2="81" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2" />

      <g fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">
        <text
          x="130"
          y="65"
          fontSize="44"
          fontWeight="800"
          textLength="270"
          lengthAdjust="spacingAndGlyphs"
        >
          <tspan fill="#FFFFFF">WEB </tspan>
          <tspan fill="#5AA2FF">TRACK</tspan>
        </text>
      </g>
    </svg>
  );
}

const inputClass =
  'w-full rounded-xl border border-white/30 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/60 transition focus:border-cyan-300 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-cyan-300/40 disabled:opacity-60';

export default function LoginPage() {
  const { signInWithWatvId } = useAuth();
  const [watvId, setWatvId] = useState('');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!watvId.trim()) {
      setError('Please enter your WATV ID.');
      return;
    }

    if (!/^\d{4}$/.test(passcode)) {
      setError('Passcode must be 4 digits.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithWatvId(watvId, passcode);
    } catch (err) {
      setError(err.message || 'Unable to log in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[#020B1F] bg-cover bg-center px-4 py-10"
      style={{ backgroundImage: "url('/images/login-galaxy.webp')" }}
    >
      <div className="flex w-full flex-col-reverse items-center justify-center gap-6 md:flex-row md:items-stretch">
        {/* Kaliwang card (sa cellphone, nasa ibaba): 3-image slow-mo slideshow */}
        <div className="relative h-96 w-full max-w-sm overflow-hidden rounded-3xl border border-white/30 shadow-2xl md:h-auto md:w-80">
          <img
            src="/images/login-father-dream.webp"
            alt="Father's Dream: Completing the Gospel of the Kingdom"
            className="promo-slide promo-slide--1"
          />
          <img
            src="/images/mothers_star.jpg"
            alt="Mother's Stars"
            className="promo-slide promo-slide--2"
          />
          <img
            src="/images/fly-up.jpg"
            alt="Fly up to the ends of the universe!"
            className="promo-slide promo-slide--3"
          />
        </div>

        {/* Glass login card na may umiikot na neon frame */}
        <div className="relative flex w-full max-w-sm">
          <div className="neon-glow" aria-hidden="true">
            <div className="neon-ring" />
          </div>

          <div className="relative z-10 flex w-full flex-col justify-center rounded-3xl border border-white/30 bg-slate-950/35 p-8 shadow-2xl backdrop-blur-xl">
            <div className="mb-8 text-center">
              <WebTrackBrandMark />
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
                Welcome back
              </h1>
              <p className="mt-1 text-sm text-white/75">Log in to continue</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="watv_id" className="mb-1.5 block text-sm font-medium text-white/90">
                  WATV ID
                </label>
                <input
                  id="watv_id"
                  type="text"
                  autoComplete="username"
                  placeholder="Enter your WATV ID"
                  value={watvId}
                  onChange={(e) => setWatvId(e.target.value)}
                  disabled={submitting}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="passcode" className="mb-1.5 block text-sm font-medium text-white/90">
                  4-Digit Passcode
                </label>
                <input
                  id="passcode"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={passcode}
                  onChange={(e) =>
                    setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  disabled={submitting}
                  className={`${inputClass} text-center tracking-[0.4em]`}
                />
                <p className="mt-2 text-center text-xs text-white/70">Shared passcode</p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-300/50 bg-red-500/25 px-3 py-2 text-xs text-white"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#1266D5] py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#2A7DEB] focus:outline-none focus:ring-2 focus:ring-cyan-300 disabled:opacity-60"
              >
                {submitting ? 'Logging in...' : 'Login'}
              </button>
            </form>
          </div>

          <div className="neon-ring" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}