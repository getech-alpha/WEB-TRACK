import { X, Users } from 'lucide-react';
import { groupMembersByGroupUnitTitle } from '../../utils/dashboardMetrics';

const GROUP_ORDER = [
  'Male Adult',
  'Female Adult',
  'Male Youth',
  'Female Youth',
  'Male Highschool',
  'Female Highschool',
  'Elementary Preschool',
  'Ungrouped',
];

const TITLE_ORDER = [
  'Elder',
  'Missionary',
  'Deacon/Deaconess',
  'Evangelist 2',
  'Evangelist 1',
  'Member 2',
  'Member 1',
  'NMSchool',
  'None',
];

function getGroupRank(groupName) {
  const idx = GROUP_ORDER.indexOf(String(groupName || '').trim());
  return idx === -1 ? GROUP_ORDER.length : idx;
}

function getUnitRank(unitName) {
  const match = String(unitName || '').match(/\d+/);
  if (!match) return 999;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : 999;
}

function getTitleRank(titleName) {
  const idx = TITLE_ORDER.indexOf(String(titleName || '').trim());
  return idx === -1 ? TITLE_ORDER.length : idx;
}

function sortGroupedBreakdown(grouped = []) {
  return [...grouped]
    .sort((a, b) => {
      const diff = getGroupRank(a.groupName) - getGroupRank(b.groupName);
      if (diff !== 0) return diff;
      return String(a.groupName || '').localeCompare(String(b.groupName || ''));
    })
    .map((group) => ({
      ...group,
      units: [...(group.units || [])]
        .sort((a, b) => {
          const diff = getUnitRank(a.unitName) - getUnitRank(b.unitName);
          if (diff !== 0) return diff;
          return String(a.unitName || '').localeCompare(String(b.unitName || ''));
        })
        .map((unit) => ({
          ...unit,
          titles: [...(unit.titles || [])]
            .sort((a, b) => {
              const diff = getTitleRank(a.titleName) - getTitleRank(b.titleName);
              if (diff !== 0) return diff;
              return String(a.titleName || '').localeCompare(String(b.titleName || ''));
            })
            .map((titleGroup) => ({
              ...titleGroup,
              members: [...(titleGroup.members || [])].sort((x, y) =>
                String(x.full_name || x.name || '').localeCompare(
                  String(y.full_name || y.name || '')
                )
              ),
            })),
        })),
    }));
}

export default function MetricBreakdownModal({
  open,
  title,
  subtitle,
  members = [],
  metaById = {},
  onClose,
}) {
  if (!open) return null;

  const grouped = sortGroupedBreakdown(groupMembersByGroupUnitTitle(members, metaById));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--wt-border)] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--wt-primary)]" />
              <h3 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                {title} ({members.length})
              </h3>
            </div>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--wt-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
            aria-label="Close breakdown"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {grouped.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--wt-border)] p-8 text-center text-sm text-[var(--wt-muted)]">
              Walang naitalang member para sa kategoryang ito ngayong buwan.
            </div>
          ) : (
            grouped.map((group) => (
              <div
                key={group.groupName}
                className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5"
              >
                <h4 className="text-sm font-bold text-[var(--wt-navy)] dark:text-white">
                  {group.groupName}
                </h4>

                <div className="mt-2.5 space-y-2">
                  {group.units.map((unit) =>
                    unit.titles.map((titleGroup) => (
                      <ul
                        key={`${unit.unitName}-${titleGroup.titleName}`}
                        className="divide-y divide-[var(--wt-border)]/60 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] px-3"
                      >
                        {titleGroup.members.map((m) => (
                          <li
                            key={m.id}
                            className="flex items-center justify-between py-1.5 text-xs"
                          >
                            <span className="font-medium text-[var(--wt-text)]">
                              {m.full_name || m.name}
                            </span>
                            {m.meta?.count != null && (
                              <span className="rounded-full bg-[var(--wt-primary)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--wt-primary)]">
                                {m.meta.count} worships
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}