import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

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
      setError(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            WEB TRACK Login
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Admin-managed accounts
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="watv_id"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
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
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="passcode"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              4-Digit Passcode
            </label>
            <input
              id="passcode"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value.replace(/\D/g, '').slice(0, 4))}
              disabled={submitting}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm tracking-[0.4em] text-center text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 disabled:bg-slate-100"
            />
            <p className="text-xs text-slate-500 mt-2 text-center">
              Shared passcode · Admin-managed accounts
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}