import { useState } from 'react';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';

const TITLE_OPTIONS = [
  'NMSchool',
  'Member 1',
  'Member 2',
  'Evangelist 1',
  'Evangelist 2',
  'Deacon/Deaconess',
  'Missionary',
  'Elder',
  'None',
];

const UNIT_OPTIONS = [1, 2, 3, 4, 5];

export default function AddMemberCard({ groups = [], onMemberAdded, currentUserId }) {
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('NMSchool');
  const [groupId, setGroupId] = useState(groups?.[0]?.id || '');
  const [unitNumber, setUnitNumber] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const effectiveGroupId = groupId || groups?.[0]?.id || '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!fullName.trim()) {
      setError('Please enter the member’s full name.');
      return;
    }
    if (!effectiveGroupId) {
      setError('Please select an Age Group.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: insertError } = await supabase.from('members').insert({
        full_name: fullName.trim(),
        title,
        group_id: effectiveGroupId,
        unit_number: Number(unitNumber),
        membership_status: 'active',
        created_by: currentUserId || null,
      });

      if (insertError) throw insertError;

      setSuccess(`Added "${fullName.trim()}" successfully.`);
      setFullName('');
      setTitle('NMSchool');
      setUnitNumber('1');
      onMemberAdded?.();
    } catch (err) {
      setError(err?.message || 'Failed to add member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-sm">
      <div className="mb-5 flex items-center gap-3 border-b border-[var(--wt-border)] pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--wt-primary)]/10 text-[var(--wt-primary)]">
          <PlusCircle className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[var(--wt-navy)] dark:text-white">
            Add Member
          </h2>
          <p className="text-xs text-[var(--wt-muted)]">
            Register a new member into WEB TRACK
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-2.5 text-xs font-medium text-[#E5484D]">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#20A878]/30 bg-[#20A878]/10 px-4 py-2.5 text-xs font-medium text-[#20A878]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
            1. Full Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Juan Dela Cruz"
            className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-2.5 text-sm text-[var(--wt-text)] outline-none transition focus:border-[var(--wt-primary)]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
              2. Title
            </label>
            <select
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none transition focus:border-[var(--wt-primary)]"
            >
              {TITLE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
              3. Age Group
            </label>
            <select
              value={effectiveGroupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none transition focus:border-[var(--wt-primary)]"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
            4. Unit
          </label>
          <select
            value={unitNumber}
            onChange={(e) => setUnitNumber(e.target.value)}
            className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none transition focus:border-[var(--wt-primary)] sm:max-w-[200px]"
          >
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                Unit {u}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--wt-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
          >
            <PlusCircle className="h-4 w-4" />
            {submitting ? 'Saving...' : 'Save Member'}
          </button>
        </div>
      </form>
    </section>
  );
}