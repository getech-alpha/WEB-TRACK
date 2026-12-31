import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';

const TITLE_ORDER = {
  'evangelist 2': 1,
  'evangelist 1': 2,
  nmschool: 3,
  'new member school': 3,
  none: 4,
};

function getTitleRank(title) {
  const key = (title || 'none').trim().toLowerCase();
  return TITLE_ORDER[key] ?? 99;
}

function getUnitNumber(member) {
  const raw =
    member?.unit_number ??
    member?.unit ??
    member?.unit_name ??
    member?.units?.name ??
    '';
  const match = String(raw).match(/\d+/);
  return match ? Number(match[0]) : 999;
}

function getUnitLabel(member) {
  const raw =
    member?.unit_number ??
    member?.unit ??
    member?.unit_name ??
    member?.units?.name ??
    '';
  const cleaned = String(raw).trim();
  if (!cleaned) return 'Unit —';
  return /^unit\b/i.test(cleaned) ? cleaned : `Unit ${cleaned}`;
}

export default function UrgentActionModal({
  open,
  actionType, // 'attendance' | 'tithes' | 'edulms' | null
  title,
  sectionHeading,
  emptyNotice,
  members = [],
  metaById = {},
  onClose,
}) {
  const [copied, setCopied] = useState(false);
  const isPeriodGated = Boolean(emptyNotice);

  const groupedSections = useMemo(() => {
    if (isPeriodGated) return [];

    const map = new Map();

    for (const m of members) {
      const groupLabel = (m?.group_name || m?.age_group || 'UNGROUPED').toUpperCase();
      if (!map.has(groupLabel)) map.set(groupLabel, []);
      map.get(groupLabel).push(m);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([groupName, list]) => {
        const sorted = [...list].sort((a, b) => {
          const unitDiff = getUnitNumber(a) - getUnitNumber(b);
          if (unitDiff !== 0) return unitDiff;

          const titleDiff = getTitleRank(a?.title) - getTitleRank(b?.title);
          if (titleDiff !== 0) return titleDiff;

          const nameA = (a?.full_name || a?.name || '').toLowerCase();
          const nameB = (b?.full_name || b?.name || '').toLowerCase();
          return nameA.localeCompare(nameB);
        });
        return { groupName, members: sorted };
      });
  }, [members, isPeriodGated]);

  const plainTextExport = useMemo(() => {
    const lines = [
      'URGENT: NEED ATTENTION⚠️',
      '',
      sectionHeading || title || 'Urgent List',
      '',
    ];

    if (isPeriodGated) {
      lines.push(emptyNotice);
      return lines.join('\n').trim();
    }

    if (groupedSections.length === 0) {
      lines.push('No members match this criteria.');
      return lines.join('\n').trim();
    }

    for (const sec of groupedSections) {
      lines.push(`${sec.groupName}:`);
      sec.members.forEach((m, idx) => {
        const name = m?.full_name || m?.name || 'Unnamed';
        const unit = getUnitLabel(m);
        const extra =
          actionType === 'edulms'
            ? ` · ${metaById[m.id]?.completedTopics ?? 0}/3 topics`
            : '';
        lines.push(`${idx + 1}. ${name} - ${unit}${extra}`);
      });
      lines.push('');
    }

    return lines.join('\n').trim();
  }, [
    groupedSections,
    sectionHeading,
    title,
    emptyNotice,
    isPeriodGated,
    actionType,
    metaById,
  ]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainTextExport);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--wt-border)] px-5 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-2.5 py-1 text-xs font-extrabold tracking-wide text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              URGENT: NEED ATTENTION⚠️
            </div>
            <h3 className="mt-2 text-base font-bold text-[var(--wt-navy)] dark:text-white">
              {sectionHeading || title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {isPeriodGated ? (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3.5 text-sm font-medium text-amber-900 dark:text-amber-200">
              {emptyNotice}
            </div>
          ) : groupedSections.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--wt-muted)]">
              No members match this criteria.
            </p>
          ) : (
            groupedSections.map((sec) => (
              <div
                key={sec.groupName}
                className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5"
              >
                <h4 className="mb-2 text-xs font-extrabold tracking-wider text-[var(--wt-navy)] dark:text-white">
                  {sec.groupName}:
                </h4>

                <ol className="space-y-1.5 text-sm">
                  {sec.members.map((m, idx) => {
                    const name = m?.full_name || m?.name || 'Unnamed';
                    const unitLabel = getUnitLabel(m);
                    const titleLabel = m?.title || 'None';
                    const lmsCount = metaById[m.id]?.completedTopics ?? 0;

                    return (
                      <li
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--wt-card)] px-3 py-1.5 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="mr-1.5 font-bold text-[var(--wt-muted)]">
                            {idx + 1}.
                          </span>
                          <span className="font-semibold text-[var(--wt-text)]">
                            {name}
                          </span>
                          <span className="ml-2 text-[var(--wt-muted)]">
                            - {unitLabel}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {actionType === 'edulms' && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {lmsCount}/3
                            </span>
                          )}
                          <span className="rounded bg-[var(--wt-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--wt-muted)]">
                            {titleLabel}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--wt-border)] px-5 py-3">
          <span className="text-xs text-[var(--wt-muted)]">
            {isPeriodGated ? (
              'Pending weekly schedule'
            ) : (
              <>
                Total: <strong>{members.length}</strong> members
              </>
            )}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy List
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[var(--wt-primary)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}