import { useEffect, useState } from 'react';
import { RotateCcw, Target, X } from 'lucide-react';

export default function GoalTargetsModal({
  open,
  monthLabel,
  targets,
  defaults,
  onSave,
  onClose,
}) {
  const [oneXTarget, setOneXTarget] = useState(targets?.oneXTarget ?? 185);
  const [fourXTarget, setFourXTarget] = useState(targets?.fourXTarget ?? 140);
  const [titheTarget, setTitheTarget] = useState(targets?.titheTarget ?? 130);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setOneXTarget(targets?.oneXTarget ?? defaults?.oneXTarget ?? 185);
    setFourXTarget(targets?.fourXTarget ?? defaults?.fourXTarget ?? 140);
    setTitheTarget(targets?.titheTarget ?? defaults?.titheTarget ?? 130);
    setErrorMsg('');
  }, [open, targets, defaults]);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const n1 = Number(oneXTarget);
    const n4 = Number(fourXTarget);
    const nt = Number(titheTarget);

    if (
      !Number.isFinite(n1) ||
      !Number.isFinite(n4) ||
      !Number.isFinite(nt) ||
      n1 < 1 ||
      n4 < 1 ||
      nt < 1
    ) {
      setErrorMsg('Pakilagay ang valid na target numbers (1 pataas).');
      return;
    }

    onSave({
      oneXTarget: Math.round(n1),
      fourXTarget: Math.round(n4),
      titheTarget: Math.round(nt),
    });
  };

  const handleResetDefaults = () => {
    setOneXTarget(defaults?.oneXTarget ?? 185);
    setFourXTarget(defaults?.fourXTarget ?? 140);
    setTitheTarget(defaults?.titheTarget ?? 130);
    setErrorMsg('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--wt-border)] px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-md bg-[var(--wt-primary)]/15 px-2.5 py-1 text-xs font-bold text-[var(--wt-primary)]">
              <Target className="h-3.5 w-3.5" />
              Monthly Goal Targets
            </div>
            <h3 className="mt-2 text-base font-bold text-[var(--wt-navy)] dark:text-white">
              Set / Edit Targets — {monthLabel}
            </h3>
            <p className="text-xs text-[var(--wt-muted)]">
              Update target goals for 1X, 4X, and Tithers for this month.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
            aria-label="Close goal targets modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          {errorMsg && (
            <div className="rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3.5 py-2 text-xs font-medium text-[#E5484D]">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--wt-navy)] dark:text-white">
                <span>1X Goal Target</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#1266D5]" />
              </span>
              <input
                type="number"
                min={1}
                value={oneXTarget}
                onChange={(e) => setOneXTarget(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-sm font-semibold text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--wt-navy)] dark:text-white">
                <span>4X Goal Target</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#13B8B0]" />
              </span>
              <input
                type="number"
                min={1}
                value={fourXTarget}
                onChange={(e) => setFourXTarget(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-sm font-semibold text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
              />
            </label>

            <label className="block">
              <span className="mb-1 flex items-center justify-between text-xs font-semibold text-[var(--wt-navy)] dark:text-white">
                <span>Tithers Goal Target</span>
                <span className="h-2.5 w-2.5 rounded-full bg-[#F5A623]" />
              </span>
              <input
                type="number"
                min={1}
                value={titheTarget}
                onChange={(e) => setTitheTarget(e.target.value)}
                required
                className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-sm font-semibold text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--wt-border)] pt-3">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-xs font-semibold text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Default
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--wt-text)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[var(--wt-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                Save Targets
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}