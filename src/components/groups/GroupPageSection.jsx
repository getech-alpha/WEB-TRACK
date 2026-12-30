import { useEffect, useState, useCallback, useMemo } from 'react';
import { Calendar, Filter, RefreshCw, Users } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { useTheme } from '../../context/ThemeContext';

const AGE_GROUP_RANK = {
  'Male Adult': 1,
  'Female Adult': 2,
  'Male Youth': 3,
  'Female Youth': 4,
  'Male Highschool': 5,
  'Female Highschool': 6,
  'Elementary Preschool': 7,
};

const TITLE_RANK = {
  Missionary: 1,
  'Evangelist 2': 2,
  'Evangelist 1': 3,
  'Member 2': 4,
  'Member 1': 5,
  NMSchool: 6,
  'New Member School': 6,
  Children: 7,
  // Fallback ranks if legacy records still use Elder / Deacon
  Elder: 8,
  'Deacon/Deaconess': 9,
};

const SERVICE_SLOTS = [
  { key: 'tuesday_evening', label: '3rd' },
  { key: 'sabbath_morning', label: 'Mor' },
  { key: 'sabbath_afternoon', label: 'Aft' },
  { key: 'sabbath_evening', label: 'Eve' },
];

const GROUP_ICON_SLUGS = {
  'Male Adult': 'male-adult',
  'Female Adult': 'female-adult',
  'Male Youth': 'male-youth',
  'Female Youth': 'female-youth',
  'Male Highschool': 'male-highschool',
  'Female Highschool': 'female-highschool',
  'Elementary Preschool': 'elementary-kid',
};

const MONTH_OPTIONS = [
  { value: 0, short: 'Jan', upper: 'JANUARY' },
  { value: 1, short: 'Feb', upper: 'FEBRUARY' },
  { value: 2, short: 'Mar', upper: 'MARCH' },
  { value: 3, short: 'Apr', upper: 'APRIL' },
  { value: 4, short: 'May', upper: 'MAY' },
  { value: 5, short: 'Jun', upper: 'JUNE' },
  { value: 6, short: 'Jul', upper: 'JULY' },
  { value: 7, short: 'Aug', upper: 'AUGUST' },
  { value: 8, short: 'Sep', upper: 'SEPTEMBER' },
  { value: 9, short: 'Oct', upper: 'OCTOBER' },
  { value: 10, short: 'Nov', upper: 'NOVEMBER' },
  { value: 11, short: 'Dec', upper: 'DECEMBER' },
];

function getWeekOfMonth(day) {
  return Math.min(5, Math.ceil(day / 7));
}

function getMonthWeeks(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalWeeks = daysInMonth > 28 ? 5 : 4;
  return Array.from({ length: totalWeeks }, (_, idx) => idx + 1);
}

function formatWeekOrdinal(week) {
  if (week === 1) return '1st Week';
  if (week === 2) return '2nd Week';
  if (week === 3) return '3rd Week';
  if (week === 4) return '4th Week';
  return '5th Week';
}

function getWeekTueSatMap(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const map = {
    1: { tue: null, sat: null },
    2: { tue: null, sat: null },
    3: { tue: null, sat: null },
    4: { tue: null, sat: null },
    5: { tue: null, sat: null },
  };

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dow = new Date(year, month, day).getDay();
    const week = getWeekOfMonth(day);
    if (dow === 2 && map[week].tue === null) map[week].tue = day;
    if (dow === 6 && map[week].sat === null) map[week].sat = day;
  }

  return map;
}

function formatTueSatLabel(pair) {
  if (!pair) return '—';
  if (pair.tue !== null && pair.sat !== null) return `${pair.tue} - ${pair.sat}`;
  if (pair.tue !== null) return `${pair.tue}`;
  if (pair.sat !== null) return `${pair.sat}`;
  return '—';
}

export default function GroupPageSection({ groupName, groups = [], refreshKey = 0 }) {
  const { isDark } = useTheme();
  const initialDate = useMemo(() => new Date(), []);

  const [selectedYear, setSelectedYear] = useState(initialDate.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(initialDate.getMonth());
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [iconLoadFailed, setIconLoadFailed] = useState(false);

  const isOverall = groupName === 'Overall';

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return [currentYear - 1, currentYear, currentYear + 1];
  }, []);

  const monthWeeks = useMemo(
    () => getMonthWeeks(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const weekTueSatMap = useMemo(
    () => getWeekTueSatMap(selectedYear, selectedMonth),
    [selectedYear, selectedMonth]
  );

  const selectedMonthMeta = MONTH_OPTIONS[selectedMonth] || MONTH_OPTIONS[0];
  const attendanceHeaderTitle = `ATTENDANCE - ${selectedMonthMeta.upper} ${selectedYear}`;

  const isCurrentCalendarMonth =
    selectedYear === initialDate.getFullYear() && selectedMonth === initialDate.getMonth();
  const currentWeek = getWeekOfMonth(initialDate.getDate());
  const isFollowUpWindow = isCurrentCalendarMonth && currentWeek >= 2 && currentWeek <= 5;
  const isTitheReminderWindow = isCurrentCalendarMonth && currentWeek >= 3 && currentWeek <= 5;

  const groupIconSrc = useMemo(() => {
    const slug = GROUP_ICON_SLUGS[groupName];
    if (!slug) return null;
    const mode = isDark ? 'dark' : 'light';
    return `/icons/members/${slug}-${mode}.svg`;
  }, [groupName, isDark]);

  useEffect(() => {
    setIconLoadFailed(false);
  }, [groupIconSrc]);

  const groupMap = useMemo(() => {
    const map = {};
    groups.forEach((g) => {
      map[g.id] = g.name;
    });
    return map;
  }, [groups]);

  const targetGroupId = useMemo(() => {
    if (isOverall) return null;
    return groups.find((g) => g.name === groupName)?.id || null;
  }, [isOverall, groups, groupName]);

  const loadMembers = useCallback(async () => {
    if (!isOverall && !targetGroupId) return;
    setLoading(true);
    setError('');

    try {
      let query = supabase
        .from('members')
        .select('id, full_name, title, group_id, unit_number, membership_status');

      if (!isOverall && targetGroupId) {
        query = query.eq('group_id', targetGroupId);
      }

      const { data, error: fetchError } = await query;
      if (fetchError) throw fetchError;

      const memberIds = (data || []).map((m) => m.id);
      const attendanceMap = {};
      const titheMap = {};

      if (memberIds.length > 0) {
        const monthStart = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`;
        const nextMonthDate = new Date(selectedYear, selectedMonth + 1, 1);
        const nextMonthStart = `${nextMonthDate.getFullYear()}-${String(
          nextMonthDate.getMonth() + 1
        ).padStart(2, '0')}-01`;

        const [
          { data: attRows, error: attError },
          { data: titheRows, error: titheError },
        ] = await Promise.all([
          supabase
            .from('attendance_records')
            .select('member_id, service_date, service_type, attendance_code')
            .in('member_id', memberIds)
            .gte('service_date', monthStart)
            .lt('service_date', nextMonthStart),
          supabase
            .from('tithe_records')
            .select('member_id, week_number, participated')
            .in('member_id', memberIds)
            .gte('tithe_date', monthStart)
            .lt('tithe_date', nextMonthStart),
        ]);

        if (attError) throw attError;
        if (titheError) throw titheError;

        (attRows || []).forEach((row) => {
          const day = Number(String(row.service_date).split('-')[2] || 1);
          const weekNum = getWeekOfMonth(day);
          if (!attendanceMap[row.member_id]) {
            attendanceMap[row.member_id] = { total: 0, slots: {} };
          }
          attendanceMap[row.member_id].total += 1;
          attendanceMap[row.member_id].slots[`${weekNum}_${row.service_type}`] =
            row.attendance_code;
        });

        (titheRows || []).forEach((row) => {
          if (!titheMap[row.member_id]) {
            titheMap[row.member_id] = new Set();
          }
          if (row.participated) {
            titheMap[row.member_id].add(Number(row.week_number));
          }
        });
      }

      const enriched = (data || []).map((m) => {
        const att = attendanceMap[m.id] || { total: 0, slots: {} };
        const weeks = Array.from(titheMap[m.id] || []).sort((a, b) => a - b);
        return {
          ...m,
          group_name: groupMap[m.group_id] || '—',
          attendance_count: att.total,
          attendance_slots: att.slots,
          has_tithes: weeks.length > 0,
          tithe_weeks: weeks,
        };
      });

      enriched.sort((a, b) => {
        // 1. Age Group (Overall only)
        if (isOverall) {
          const groupRankA = AGE_GROUP_RANK[a.group_name] ?? 99;
          const groupRankB = AGE_GROUP_RANK[b.group_name] ?? 99;
          if (groupRankA !== groupRankB) return groupRankA - groupRankB;
        }

        // 2. Unit (1-5)
        const unitA = a.unit_number ?? 99;
        const unitB = b.unit_number ?? 99;
        if (unitA !== unitB) return unitA - unitB;

        // 3. Title / Level
        const rankA = TITLE_RANK[a.title] ?? 99;
        const rankB = TITLE_RANK[b.title] ?? 99;
        if (rankA !== rankB) return rankA - rankB;

        // 4. Name tie-breaker
        return (a.full_name || '').localeCompare(b.full_name || '');
      });

      setMembers(enriched);
    } catch (err) {
      setError(err?.message || 'Failed to load group members.');
    } finally {
      setLoading(false);
    }
  }, [isOverall, targetGroupId, groupMap, selectedYear, selectedMonth]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, refreshKey]);

  const counts = useMemo(
    () => ({
      all: members.length,
      zero: members.filter((m) => m.attendance_count === 0).length,
      one: members.filter((m) => m.attendance_count === 1).length,
      two: members.filter((m) => m.attendance_count === 2).length,
      three: members.filter((m) => m.attendance_count === 3).length,
      four: members.filter((m) => m.attendance_count >= 4).length,
      tithes: members.filter((m) => m.has_tithes).length,
      noTithes: members.filter((m) => !m.has_tithes).length,
    }),
    [members]
  );

  const filteredMembers = useMemo(() => {
    switch (filter) {
      case '0':
        return members.filter((m) => m.attendance_count === 0);
      case '1':
        return members.filter((m) => m.attendance_count === 1);
      case '2':
        return members.filter((m) => m.attendance_count === 2);
      case '3':
        return members.filter((m) => m.attendance_count === 3);
      case '4':
        return members.filter((m) => m.attendance_count >= 4);
      case 'tithes':
        return members.filter((m) => m.has_tithes);
      case 'no_tithes':
        return members.filter((m) => !m.has_tithes);
      default:
        return members;
    }
  }, [members, filter]);

  const totalColumns = (isOverall ? 5 : 4) + 1 + monthWeeks.length * 4;

  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {groupIconSrc && !iconLoadFailed ? (
              <img
                src={groupIconSrc}
                alt={`${groupName} character icon`}
                onError={() => setIconLoadFailed(true)}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-[var(--wt-border)]"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--wt-primary)]/10 text-[var(--wt-primary)]">
                <Users className="h-5 w-5" />
              </div>
            )}
            <h1 className="text-lg font-bold text-[var(--wt-navy)] dark:text-white">
              {groupName} {isOverall ? '(All Groups)' : 'Group'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-2.5 py-1.5">
              <Filter className="h-3.5 w-3.5 text-[var(--wt-muted)]" />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filter members by attendance and tithes"
                className="bg-transparent text-xs font-semibold text-[var(--wt-text)] outline-none"
              >
                <option value="all">All Members ({counts.all})</option>
                <option value="0">0 Attend ({counts.zero})</option>
                <option value="1">1 Time ({counts.one})</option>
                <option value="2">2 Times ({counts.two})</option>
                <option value="3">3 Times ({counts.three})</option>
                <option value="4">4 Times ({counts.four})</option>
                <option value="tithes">Tithes 🌾 ({counts.tithes})</option>
                <option value="no_tithes">No Tithes ({counts.noTithes})</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-2.5 py-1.5">
              <Calendar className="h-3.5 w-3.5 text-[var(--wt-muted)]" />
              <span className="text-[11px] font-semibold text-[var(--wt-muted)]">
                Previous Month -
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                aria-label="Select month"
                className="bg-transparent text-xs font-semibold text-[var(--wt-text)] outline-none"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.short}. {selectedYear}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                aria-label="Select year"
                className="border-l border-[var(--wt-border)] bg-transparent pl-1.5 text-xs font-semibold text-[var(--wt-text)] outline-none"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={loadMembers}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--wt-text)] transition hover:border-[var(--wt-primary)] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-2.5 text-xs font-medium text-[#E5484D]">
          {error}
        </div>
      )}

      {/* Compact Members & Monthly Attendance Matrix */}
      <div className="overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] font-semibold text-[var(--wt-muted)]">
              <tr>
                <th rowSpan={3} className="whitespace-nowrap border-r border-[var(--wt-border)] px-2.5 py-2">
                  Name
                </th>
                <th rowSpan={3} className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2 text-center">
                  Unit
                </th>
                <th rowSpan={3} className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2">
                  Title
                </th>
                {isOverall && (
                  <th rowSpan={3} className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2">
                    Group
                  </th>
                )}
                <th
                  colSpan={1 + monthWeeks.length * 4}
                  className="border-r border-[var(--wt-border)] px-2 py-1.5 text-center text-[var(--wt-navy)] dark:text-white"
                >
                  {attendanceHeaderTitle}
                </th>
                <th rowSpan={3} className="whitespace-nowrap px-2.5 py-2 text-center">
                  Tithes
                </th>
              </tr>
              <tr className="border-t border-[var(--wt-border)]">
                <th rowSpan={2} className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-1.5 text-center">
                  Total Attend
                </th>
                {monthWeeks.map((week) => (
                  <th
                    key={week}
                    colSpan={4}
                    className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-1 text-center"
                  >
                    {formatWeekOrdinal(week)}
                  </th>
                ))}
              </tr>
              <tr className="border-t border-[var(--wt-border)] text-[10px] font-medium text-[var(--wt-muted)]">
                {monthWeeks.map((week) => (
                  <th
                    key={`dates-${week}`}
                    colSpan={4}
                    className="whitespace-nowrap border-r border-[var(--wt-border)] px-1.5 py-1 text-center"
                    title="Tuesday - Saturday"
                  >
                    {formatTueSatLabel(weekTueSatMap[week])}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--wt-border)]">
              {loading && (
                <tr>
                  <td colSpan={totalColumns} className="px-4 py-6 text-center text-[var(--wt-muted)]">
                    Loading members...
                  </td>
                </tr>
              )}

              {!loading && filteredMembers.length === 0 && (
                <tr>
                  <td colSpan={totalColumns} className="px-4 py-8 text-center text-[var(--wt-muted)]">
                    No members found for this filter in {groupName}.
                  </td>
                </tr>
              )}

              {!loading &&
                filteredMembers.map((m) => {
                  const isCompleteGreen = m.attendance_count >= 4 && m.has_tithes;
                  const isZeroRed = isFollowUpWindow && m.attendance_count === 0;
                  const needsTitheReminder = isTitheReminderWindow && !m.has_tithes;

                  const rowBg = isCompleteGreen
                    ? 'bg-emerald-500/15'
                    : isZeroRed
                    ? 'bg-rose-500/10'
                    : '';

                  return (
                    <tr key={m.id} className={`transition hover:bg-[var(--wt-bg)]/60 ${rowBg}`}>
                      <td className="whitespace-nowrap border-r border-[var(--wt-border)] px-2.5 py-2 font-bold text-[var(--wt-navy)] dark:text-white">
                        {m.full_name}
                      </td>
                      <td className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2 text-center font-semibold">
                        {m.unit_number ?? '—'}
                      </td>
                      <td className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2 text-[var(--wt-muted)]">
                        {m.title || 'NMSchool'}
                      </td>
                      {isOverall && (
                        <td className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2 text-[var(--wt-muted)]">
                          {m.group_name}
                        </td>
                      )}
                      <td className="whitespace-nowrap border-r border-[var(--wt-border)] px-2 py-2 text-center font-bold">
                        {m.attendance_count}
                      </td>

                      {monthWeeks.map((week) =>
                        SERVICE_SLOTS.map((slot, sIdx) => {
                          const code = m.attendance_slots?.[`${week}_${slot.key}`];
                          const attended = code !== undefined && code !== null;
                          return (
                            <td
                              key={`${m.id}-${week}-${slot.key}`}
                              className={`px-1 py-2 text-center text-[11px] ${
                                sIdx === 3
                                  ? 'border-r border-[var(--wt-border)]'
                                  : 'border-r border-[var(--wt-border)]/40'
                              } ${
                                attended
                                  ? 'bg-emerald-500/15 font-bold text-emerald-700 dark:text-emerald-300'
                                  : 'text-[var(--wt-muted)]/60'
                              }`}
                            >
                              {attended ? code : '·'}
                            </td>
                          );
                        })
                      )}

                      <td className="whitespace-nowrap px-2.5 py-2 text-center">
                        {m.has_tithes ? (
                          <span
                            className="inline-flex items-center gap-1 text-sm"
                            title={`Tithed weeks: ${m.tithe_weeks.join(', ')}`}
                          >
                            🌾
                            <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                              W{m.tithe_weeks.join(',W')}
                            </span>
                          </span>
                        ) : needsTitheReminder ? (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Study and Remind
                          </span>
                        ) : (
                          <span className="text-[var(--wt-muted)]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}