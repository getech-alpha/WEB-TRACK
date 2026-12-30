import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Coins,
  HeartHandshake,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import { supabase } from './lib/supabaseClient';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/layout/AppLayout';
import AddMemberCard from './components/members/AddMemberCard';
import UpdateRecordsCard from './components/members/UpdateRecordsCard';
import GroupPageSection from './components/groups/GroupPageSection';
import PropetaBot from './components/PropetaBot';
import MetricBreakdownModal from './components/dashboard/MetricBreakdownModal';
import { isIncludedInAttendanceOrTithe } from './utils/dashboardMetrics';

const GOALS = {
  oneXTarget: 185,
  fourXTarget: 140,
  titheTarget: 130,
};

function ProgressRing({ value, max, color, label, sub, badge }) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.min(100, Math.round((value / safeMax) * 100));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-4">
      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-[var(--wt-border)]"
          />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-sm font-bold text-[var(--wt-navy)] dark:text-white">
            {value}
          </span>
          <span className="text-[10px] text-[var(--wt-muted)]">/{max}</span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[var(--wt-navy)] dark:text-white">{label}</p>
        <p className="text-xs text-[var(--wt-muted)]">{sub}</p>
        <span
          className="mt-2 inline-block rounded-md px-2.5 py-0.5 text-xs font-bold text-white"
          style={{ backgroundColor: color }}
        >
          {badge ?? `${pct}%`}
        </span>
      </div>
    </div>
  );
}

export default function App() {
  const { session, profile, assignments, loading: authLoading } = useAuth();
  const { isDark } = useTheme();
  const user = session?.user ?? null;

  const [activeGroup, setActiveGroup] = useState('Main Dashboard');
  const [activeNav, setActiveNav] = useState('dashboard');
  const [membersRefreshKey, setMembersRefreshKey] = useState(0);

  const [membersList, setMembersList] = useState([]);
  const [worshipCountsByMemberId, setWorshipCountsByMemberId] = useState({});
  const [titheMemberIds, setTitheMemberIds] = useState([]);
  const [activeBreakdown, setActiveBreakdown] = useState(null); // '1x' | '4x' | 'tithe' | null

  const [metrics, setMetrics] = useState({
    oneXAttendees: 0,
    fourXAttendees: 0,
    titheParticipants: 0,
    totalMembers: 0,
    groupsCount: 0,
    unitsCount: 0,
    noWorshipCount: 0,
    noTitheCount: 0,
    noEduLmsCount: 0,
  });
  const [groups, setGroups] = useState([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [pendingModulesNotice, setPendingModulesNotice] = useState(false);

  const loadDashboardData = useCallback(async () => {
    if (!user?.id) return;
    setDataLoading(true);
    setDataError('');
    setPendingModulesNotice(false);

    try {
      const [
        { data: groupsData, count: groupsCount, error: groupsError },
        { count: unitsCount, error: unitsError },
        { data: membersRows, count: membersCount, error: membersError },
      ] = await Promise.all([
        supabase
          .from('groups')
          .select('id, name, slug, sort_order, is_active', { count: 'exact' })
          .order('sort_order', { ascending: true }),
        supabase.from('units').select('*', { count: 'exact', head: true }),
        supabase.from('members').select('*', { count: 'exact' }),
      ]);

      const coreError = groupsError || unitsError || membersError;
      if (coreError) throw coreError;

      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const nextMonthStart = `${nextMonthDate.getFullYear()}-${String(
        nextMonthDate.getMonth() + 1
      ).padStart(2, '0')}-01`;

      const [
        { data: attRows, error: attError },
        { data: titheRows, error: titheError },
        lmsRes,
      ] = await Promise.all([
        supabase
          .from('attendance_records')
          .select('member_id')
          .gte('service_date', monthStart)
          .lt('service_date', nextMonthStart),
        supabase
          .from('tithe_records')
          .select('member_id, participated')
          .eq('participated', true)
          .gte('tithe_date', monthStart)
          .lt('tithe_date', nextMonthStart),
        supabase.from('edulms_progress').select('*', { count: 'exact', head: true }),
      ]);

      const hasMissingTable =
        Boolean(attError) || Boolean(titheError) || Boolean(lmsRes?.error);
      if (hasMissingTable) {
        setPendingModulesNotice(true);
      }

      const countByMember = {};
      if (!attError && attRows) {
        attRows.forEach((row) => {
          countByMember[row.member_id] = (countByMember[row.member_id] || 0) + 1;
        });
      }

      const titheMemberSet = new Set();
      if (!titheError && titheRows) {
        titheRows.forEach((row) => {
          if (row.participated) {
            titheMemberSet.add(row.member_id);
          }
        });
      }

      const groupNameById = new Map(
        (groupsData || []).map((g) => [g.id, g.name])
      );

      const allMembers = (membersRows || []).map((m) => ({
        ...m,
        group_name: m.group_name || groupNameById.get(m.group_id) || '',
      }));

      const eligibleMembers = allMembers.filter(isIncludedInAttendanceOrTithe);

      const oneXMembers = eligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 1
      );
      const fourXMembers = eligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 4
      );
      const titheMembers = eligibleMembers.filter((m) => titheMemberSet.has(m.id));

      const memberTotal = membersCount ?? allMembers.length;
      const noWorshipCount = eligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) === 0
      ).length;
      const noTitheCount = eligibleMembers.filter((m) => !titheMemberSet.has(m.id)).length;

      setMembersList(allMembers);
      setWorshipCountsByMemberId(countByMember);
      setTitheMemberIds(Array.from(titheMemberSet));
      setGroups(groupsData || []);
      setMetrics({
        oneXAttendees: oneXMembers.length,
        fourXAttendees: fourXMembers.length,
        titheParticipants: titheMembers.length,
        totalMembers: memberTotal,
        groupsCount: groupsCount ?? 0,
        unitsCount: unitsCount ?? 0,
        noWorshipCount,
        noTitheCount,
        noEduLmsCount: memberTotal,
      });
    } catch (err) {
      setDataError(err?.message || 'Failed to load live dashboard data.');
    } finally {
      setDataLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) {
      loadDashboardData();
    }
  }, [user?.id, loadDashboardData]);

  const breakdownConfig = useMemo(() => {
    const eligibleMembers = membersList.filter(isIncludedInAttendanceOrTithe);
    const titheSet = new Set(titheMemberIds);

    if (activeBreakdown === '1x') {
      return {
        title: '1X Attendees',
        members: eligibleMembers.filter(
          (m) => Number(worshipCountsByMemberId[m.id] || 0) >= 1
        ),
      };
    }
    if (activeBreakdown === '4x') {
      return {
        title: '4X Attendees',
        members: eligibleMembers.filter(
          (m) => Number(worshipCountsByMemberId[m.id] || 0) >= 4
        ),
      };
    }
    if (activeBreakdown === 'tithe') {
      return {
        title: 'Tithe Participants',
        members: eligibleMembers.filter((m) => titheSet.has(m.id)),
      };
    }
    return null;
  }, [activeBreakdown, membersList, worshipCountsByMemberId, titheMemberIds]);

  const breakdownMetaById = useMemo(() => {
    const map = {};
    for (const m of membersList) {
      map[m.id] = { count: Number(worshipCountsByMemberId[m.id] || 0) };
    }
    return map;
  }, [membersList, worshipCountsByMemberId]);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--wt-bg)] text-[var(--wt-text)]">
        <p className="text-sm font-medium text-[var(--wt-muted)]">Loading WEB TRACK...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const primaryRole = assignments?.[0]?.role || profile?.role || 'member';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    weekday: 'short',
  });

  const isAddMemberTab = activeNav === 'add-member' || activeNav === 'add';
  const isUpdateRecordsTab = activeNav === 'update-records';
  const isSubTab = isAddMemberTab || isUpdateRecordsTab;
  const isGroupPage = !isSubTab && activeGroup !== 'Main Dashboard';

  const kpiCards = [
    {
      key: '1x',
      label: '1X Attendees',
      value: metrics.oneXAttendees,
      icon: Users,
      accent: '#1266D5',
      onClick: () => setActiveBreakdown('1x'),
    },
    {
      key: '4x',
      label: '4X Attendees',
      value: metrics.fourXAttendees,
      icon: CalendarCheck,
      accent: '#13B8B0',
      onClick: () => setActiveBreakdown('4x'),
    },
    {
      key: 'tithe',
      label: 'Tithe Participants',
      value: metrics.titheParticipants,
      icon: Coins,
      accent: '#F5A623',
      onClick: () => setActiveBreakdown('tithe'),
    },
    {
      key: 'total',
      label: 'Total Members',
      value: metrics.totalMembers > 0 ? metrics.totalMembers : '180+ target',
      icon: Users,
      accent: '#0A2348',
      onClick: () => {
        setActiveGroup('Overall');
        setActiveNav('dashboard');
      },
    },
  ];

  const urgentActions = [
    {
      title: 'Come & Encourage',
      subtitle: `(No Worship Attend · ${metrics.noWorshipCount})`,
      color: '#1266D5',
      icon: Users,
      nav: 'attendance',
    },
    {
      title: 'Return to God',
      subtitle: `(No Tithes · ${metrics.noTitheCount})`,
      color: '#20A878',
      icon: HeartHandshake,
      nav: 'tithes',
    },
    {
      title: 'Feed & Care',
      subtitle: '(EduLMS Update)',
      color: '#F5A623',
      icon: BookOpen,
      nav: 'edulms',
    },
  ];

  return (
    <AppLayout
      activeGroup={activeGroup}
      onSelectGroup={(group) => {
        setActiveGroup(group);
        setActiveNav('dashboard');
      }}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
    >
      {isSubTab ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveNav('dashboard')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-card)] px-3.5 py-2 text-xs font-semibold text-[var(--wt-text)] transition hover:border-[var(--wt-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Main Dashboard
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveNav('add-member')}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isAddMemberTab
                    ? 'bg-[var(--wt-primary)] text-white'
                    : 'border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)]'
                }`}
              >
                Add Member
              </button>
              <button
                type="button"
                onClick={() => setActiveNav('update-records')}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  isUpdateRecordsTab
                    ? 'bg-[var(--wt-primary)] text-white'
                    : 'border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)]'
                }`}
              >
                Update Records
              </button>
            </div>
          </div>

          {isAddMemberTab && (
            <AddMemberCard
              groups={groups}
              currentUserId={user?.id}
              onMemberAdded={() => {
                loadDashboardData();
                setMembersRefreshKey((k) => k + 1);
              }}
            />
          )}

          {isUpdateRecordsTab && (
            <UpdateRecordsCard
              groups={groups}
              currentUserId={user?.id}
              onRecordSaved={() => {
                loadDashboardData();
                setMembersRefreshKey((k) => k + 1);
              }}
            />
          )}
        </div>
      ) : isGroupPage ? (
        <GroupPageSection
          groupName={activeGroup}
          groups={groups}
          refreshKey={membersRefreshKey}
        />
      ) : (
        <div className="space-y-5">
          {/* Top Banner */}
          <section className="relative z-0 isolate rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-[var(--wt-navy)] dark:text-white">
                    Welcome to WEB TRACK!
                  </h1>
                  <span className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-1 text-xs font-semibold text-[var(--wt-text)]">
                    {todayLabel}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[var(--wt-muted)]">
                  Tracking Member Attendance, Tithes, and EduLMS Progress · {activeGroup} ({primaryRole})
                </p>
              </div>

              <div className="flex items-center gap-3">
                <PropetaBot theme={isDark ? 'dark' : 'light'} />
                <button
                  type="button"
                  onClick={loadDashboardData}
                  disabled={dataLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--wt-text)] transition hover:border-[var(--wt-primary)] disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
                  {dataLoading ? 'Syncing...' : 'Refresh Data'}
                </button>
              </div>
            </div>
          </section>

          {dataError && (
            <div className="rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-3 text-sm font-medium text-[#E5484D]">
              {dataError}
            </div>
          )}

          {pendingModulesNotice && !dataError && (
            <div className="rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 px-4 py-2.5 text-xs text-[var(--wt-text)]">
              Live member, attendance, &amp; tithe counts connected. EduLMS progress table will populate live metrics in Phase 7.
            </div>
          )}

          {/* Row 1: 4 Clickable Centered KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpiCards.map(({ key, label, value, icon: Icon, accent, onClick }) => (
              <button
                key={key}
                type="button"
                onClick={onClick}
                className="flex flex-col items-center justify-center rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 text-center shadow-sm transition hover:border-[var(--wt-primary)]"
              >
                <div className="mb-2.5 flex items-center gap-2">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold text-[var(--wt-muted)]">{label}</p>
                </div>
                <p className="text-center text-3xl font-extrabold text-[var(--wt-navy)] dark:text-white">
                  {dataLoading ? '…' : value}
                </p>
              </button>
            ))}
          </section>

          {/* Row 2: Monthly Goal Progress + Urgent Action */}
          <section className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 shadow-sm lg:col-span-8">
              <div className="mb-4">
                <h2 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                  Monthly Goal Progress
                </h2>
                <p className="text-xs text-[var(--wt-muted)]">
                  Target goals for this month. Actual results will be updated from database.
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <ProgressRing
                  value={metrics.oneXAttendees}
                  max={GOALS.oneXTarget}
                  color="#1266D5"
                  label="1X Goal"
                  sub={`Target: ${GOALS.oneXTarget}`}
                />
                <ProgressRing
                  value={metrics.fourXAttendees}
                  max={GOALS.fourXTarget}
                  color="#13B8B0"
                  label="4X Goal"
                  sub={`Target: ${GOALS.fourXTarget}`}
                />
                <ProgressRing
                  value={metrics.titheParticipants}
                  max={GOALS.titheTarget}
                  color="#F5A623"
                  label="Tithers Goal"
                  sub={`Target: ${GOALS.titheTarget}`}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 shadow-sm lg:col-span-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-[var(--wt-primary)]" />
                  <h2 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                    Urgent Action
                  </h2>
                </div>
                <span className="text-xs text-[var(--wt-muted)]">
                  {groups.length} active groups ready
                </span>
              </div>

              <div className="space-y-2.5">
                {urgentActions.map(({ title, subtitle, color, icon: Icon, nav }) => (
                  <div
                    key={title}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                        style={{ backgroundColor: color }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[var(--wt-navy)] dark:text-white">
                          {title}
                        </p>
                        <p className="truncate text-[11px] text-[var(--wt-muted)]">{subtitle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav(nav)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                      style={{ backgroundColor: color }}
                    >
                      View List
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      <MetricBreakdownModal
        open={Boolean(breakdownConfig)}
        title={breakdownConfig?.title || ''}
        members={breakdownConfig?.members || []}
        metaById={breakdownMetaById}
        onClose={() => setActiveBreakdown(null)}
      />
    </AppLayout>
  );
}