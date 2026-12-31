import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Coins,
  HeartHandshake,
  RefreshCw,
  SlidersHorizontal,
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
import UrgentActionModal from './components/dashboard/UrgentActionModal';
import GoalTargetsModal from './components/dashboard/GoalTargetsModal';
import { isIncludedInAttendanceOrTithe } from './utils/dashboardMetrics';

const DEFAULT_GOALS = {
  oneXTarget: 185,
  fourXTarget: 140,
  titheTarget: 130,
};

const AUTO_BACK_SECONDS = 10;

const URGENT_ELIGIBLE_TITLES = new Set([
  'evangelist 2',
  'evangelist 1',
  'nmschool',
  'new member school',
  'none',
  '',
]);

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function loadSavedMonthGoals(monthKey) {
  try {
    const raw = localStorage.getItem(`webtrack_goal_targets_${monthKey}`);
    if (!raw) return DEFAULT_GOALS;
    const parsed = JSON.parse(raw);
    return {
      oneXTarget: Number(parsed?.oneXTarget) > 0 ? Number(parsed.oneXTarget) : DEFAULT_GOALS.oneXTarget,
      fourXTarget: Number(parsed?.fourXTarget) > 0 ? Number(parsed.fourXTarget) : DEFAULT_GOALS.fourXTarget,
      titheTarget: Number(parsed?.titheTarget) > 0 ? Number(parsed.titheTarget) : DEFAULT_GOALS.titheTarget,
    };
  } catch {
    return DEFAULT_GOALS;
  }
}

function isUrgentEligibleMember(member) {
  if (!isIncludedInAttendanceOrTithe(member)) return false;

  const groupText = `${member?.group_name || ''} ${member?.age_group || ''}`
    .trim()
    .toLowerCase();
  if (groupText.includes('elementary') || groupText.includes('preschool')) {
    return false;
  }

  const normalizedTitle = (member?.title || '').trim().toLowerCase();
  return URGENT_ELIGIBLE_TITLES.has(normalizedTitle);
}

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

  const monthKey = useMemo(() => getCurrentMonthKey(), []);
  const monthLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const [goalTargets, setGoalTargets] = useState(() => loadSavedMonthGoals(monthKey));
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);

  // Toggle for showing all members (including Elementary Preschool) with auto-back timer
  const [showAllMembersGoals, setShowAllMembersGoals] = useState(false);
  const [autoBackRemaining, setAutoBackRemaining] = useState(0);

  const [membersList, setMembersList] = useState([]);
  const [worshipCountsByMemberId, setWorshipCountsByMemberId] = useState({});
  const [titheMemberIds, setTitheMemberIds] = useState([]);
  const [eduLmsCountsByMemberId, setEduLmsCountsByMemberId] = useState({});
  const [activeBreakdown, setActiveBreakdown] = useState(null); // '1x' | '4x' | 'tithe' | null
  const [activeUrgentAction, setActiveUrgentAction] = useState(null); // 'attendance' | 'tithes' | 'edulms' | null

  const [metrics, setMetrics] = useState({
    oneXAttendees: 0,
    fourXAttendees: 0,
    titheParticipants: 0,
    allOneXAttendees: 0,
    allFourXAttendees: 0,
    allTitheParticipants: 0,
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

  useEffect(() => {
    if (!showAllMembersGoals) {
      setAutoBackRemaining(0);
      return;
    }

    setAutoBackRemaining(AUTO_BACK_SECONDS);
    const interval = setInterval(() => {
      setAutoBackRemaining((prev) => {
        if (prev <= 1) {
          setShowAllMembersGoals(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [showAllMembersGoals]);

  const handleToggleAllMembersGoals = () => {
    if (showAllMembersGoals) {
      setShowAllMembersGoals(false);
      setAutoBackRemaining(0);
    } else {
      setShowAllMembersGoals(true);
    }
  };

  const handleSaveGoalTargets = (nextTargets) => {
    setGoalTargets(nextTargets);
    try {
      localStorage.setItem(
        `webtrack_goal_targets_${monthKey}`,
        JSON.stringify(nextTargets)
      );
    } catch {
      // Ignore storage quota errors
    }
    setIsGoalModalOpen(false);
  };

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
        { data: lmsRows, error: lmsError },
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
        supabase
          .from('edulms_progress')
          .select('member_id, is_completed')
          .eq('is_completed', true),
      ]);

      const hasMissingTable =
        Boolean(attError) || Boolean(titheError) || Boolean(lmsError);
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

      const lmsCountByMember = {};
      if (!lmsError && lmsRows) {
        lmsRows.forEach((row) => {
          if (row.is_completed) {
            lmsCountByMember[row.member_id] =
              (lmsCountByMember[row.member_id] || 0) + 1;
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
      const urgentEligibleMembers = allMembers.filter(isUrgentEligibleMember);

      const oneXMembers = eligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 1
      );
      const fourXMembers = eligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 4
      );
      const titheMembers = eligibleMembers.filter((m) => titheMemberSet.has(m.id));

      const allOneXMembers = allMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 1
      );
      const allFourXMembers = allMembers.filter(
        (m) => Number(countByMember[m.id] || 0) >= 4
      );
      const allTitheMembers = allMembers.filter((m) => titheMemberSet.has(m.id));

      const memberTotal = membersCount ?? allMembers.length;
      const noWorshipCount = urgentEligibleMembers.filter(
        (m) => Number(countByMember[m.id] || 0) === 0
      ).length;
      const noTitheCount = urgentEligibleMembers.filter(
        (m) => !titheMemberSet.has(m.id)
      ).length;
      const noEduLmsCount = urgentEligibleMembers.filter(
        (m) => Number(lmsCountByMember[m.id] || 0) < 3
      ).length;

      setMembersList(allMembers);
      setWorshipCountsByMemberId(countByMember);
      setTitheMemberIds(Array.from(titheMemberSet));
      setEduLmsCountsByMemberId(lmsCountByMember);
      setGroups(groupsData || []);
      setMetrics({
        oneXAttendees: oneXMembers.length,
        fourXAttendees: fourXMembers.length,
        titheParticipants: titheMembers.length,
        allOneXAttendees: allOneXMembers.length,
        allFourXAttendees: allFourXMembers.length,
        allTitheParticipants: allTitheMembers.length,
        totalMembers: memberTotal,
        groupsCount: groupsCount ?? 0,
        unitsCount: unitsCount ?? 0,
        noWorshipCount,
        noTitheCount,
        noEduLmsCount,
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

  const urgentModalConfig = useMemo(() => {
    if (!activeUrgentAction) return null;

    const dayOfMonth = new Date().getDate();
    const afterWeek1 = dayOfMonth > 7;
    const afterWeek2 = dayOfMonth > 14;
    const eligible = membersList.filter(isUrgentEligibleMember);
    const titheSet = new Set(titheMemberIds);

    if (activeUrgentAction === 'attendance') {
      const list = afterWeek1
        ? eligible.filter((m) => Number(worshipCountsByMemberId[m.id] || 0) === 0)
        : [];
      return {
        actionType: 'attendance',
        title: 'Come & Encourage',
        sectionHeading: 'No Worship Attendance',
        emptyNotice: !afterWeek1
          ? 'REMINDER: The list of members who have not yet attended will be shown starting next week.'
          : null,
        members: list,
      };
    }

    if (activeUrgentAction === 'tithes') {
      const list = afterWeek2
        ? eligible.filter((m) => !titheSet.has(m.id))
        : [];
      return {
        actionType: 'tithes',
        title: 'Return to God',
        sectionHeading: 'No Tithes Record',
        emptyNotice: !afterWeek2
          ? 'REMINDER: The list of members with no tithes record will be shown starting after the 2nd week.'
          : null,
        members: list,
      };
    }

    if (activeUrgentAction === 'edulms') {
      const list = afterWeek1
        ? eligible.filter((m) => Number(eduLmsCountsByMemberId[m.id] || 0) < 3)
        : [];
      return {
        actionType: 'edulms',
        title: 'Feed & Care',
        sectionHeading: 'EduLMS Update',
        emptyNotice: !afterWeek1
          ? 'REMINDER: The list of members needing an EduLMS update will be shown starting next week.'
          : null,
        members: list,
      };
    }

    return null;
  }, [
    activeUrgentAction,
    membersList,
    titheMemberIds,
    worshipCountsByMemberId,
    eduLmsCountsByMemberId,
  ]);

  const urgentMetaById = useMemo(() => {
    const map = {};
    for (const m of membersList) {
      map[m.id] = {
        worshipCount: Number(worshipCountsByMemberId[m.id] || 0),
        completedTopics: Number(eduLmsCountsByMemberId[m.id] || 0),
      };
    }
    return map;
  }, [membersList, worshipCountsByMemberId, eduLmsCountsByMemberId]);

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
      key: 'attendance',
      title: 'Come & Encourage',
      subtitle: `(No Worship Attend · ${metrics.noWorshipCount})`,
      color: '#1266D5',
      icon: Users,
    },
    {
      key: 'tithes',
      title: 'Return to God',
      subtitle: `(No Tithes · ${metrics.noTitheCount})`,
      color: '#20A878',
      icon: HeartHandshake,
    },
    {
      key: 'edulms',
      title: 'Feed & Care',
      subtitle: `(EduLMS Update · ${metrics.noEduLmsCount})`,
      color: '#F5A623',
      icon: BookOpen,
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
              Live member, attendance, &amp; tithe counts connected. Some optional progress rows may still be syncing.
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
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                    Monthly Goal Progress
                  </h2>
                  <p className="text-xs text-[var(--wt-muted)]">
                    Target goals for this month ({monthLabel}). Actual results will be updated from database.
                  </p>
                </div>

                {/* Upper-right Auto-back Toggle + Set/Edit Button */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showAllMembersGoals}
                    onClick={handleToggleAllMembersGoals}
                    title="Include Elementary Preschool total counts (auto-back)"
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      showAllMembersGoals
                        ? 'border-[var(--wt-primary)] bg-[var(--wt-primary)]/10 text-[var(--wt-primary)]'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    <span
                      className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition ${
                        showAllMembersGoals ? 'bg-[var(--wt-primary)]' : 'bg-slate-400/50'
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 transform rounded-full bg-white transition ${
                          showAllMembersGoals ? 'translate-x-3.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                    <span>
                      {showAllMembersGoals
                        ? `All + Elem/Pre (${autoBackRemaining}s)`
                        : 'All + Elem/Pre'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsGoalModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--wt-navy)] transition hover:border-[var(--wt-primary)] dark:text-white"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Set / Edit
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <ProgressRing
                  value={metrics.oneXAttendees}
                  max={goalTargets.oneXTarget}
                  color="#1266D5"
                  label="1X Goal"
                  sub={`Target: ${goalTargets.oneXTarget}`}
                />
                <ProgressRing
                  value={metrics.fourXAttendees}
                  max={goalTargets.fourXTarget}
                  color="#13B8B0"
                  label="4X Goal"
                  sub={`Target: ${goalTargets.fourXTarget}`}
                />
                <ProgressRing
                  value={metrics.titheParticipants}
                  max={goalTargets.titheTarget}
                  color="#F5A623"
                  label="Tithers Goal"
                  sub={`Target: ${goalTargets.titheTarget}`}
                />
              </div>

              {showAllMembersGoals && (
                <div className="mt-3.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)]/70 p-3">
                  <div className="mb-2 flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[var(--wt-navy)] dark:text-white">
                      All Members with Children
                    </span>
                    <span className="text-[var(--wt-muted)]">
                      Auto-back in {autoBackRemaining}s
                    </span>
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    <div className="rounded-lg border border-[#1266D5]/30 bg-[#1266D5]/10 px-3 py-2 text-center">
                      <p className="text-[10px] font-bold uppercase text-[#1266D5]">1X Total</p>
                      <p className="text-lg font-extrabold text-[#1266D5]">
                        {metrics.allOneXAttendees}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#13B8B0]/30 bg-[#13B8B0]/10 px-3 py-2 text-center">
                      <p className="text-[10px] font-bold uppercase text-[#13B8B0]">4X Total</p>
                      <p className="text-lg font-extrabold text-[#13B8B0]">
                        {metrics.allFourXAttendees}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/15 px-3 py-2 text-center">
                      <p className="text-[10px] font-bold uppercase text-[#D48806]">Tithers Total</p>
                      <p className="text-lg font-extrabold text-[#D48806]">
                        {metrics.allTitheParticipants}
                      </p>
                    </div>
                  </div>
                </div>
              )}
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
                {urgentActions.map(({ key, title, subtitle, color, icon: Icon }) => (
                  <div
                    key={key}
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
                      onClick={() => setActiveUrgentAction(key)}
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

      <UrgentActionModal
        open={Boolean(urgentModalConfig)}
        actionType={urgentModalConfig?.actionType || null}
        title={urgentModalConfig?.title || ''}
        sectionHeading={urgentModalConfig?.sectionHeading || ''}
        emptyNotice={urgentModalConfig?.emptyNotice || null}
        members={urgentModalConfig?.members || []}
        metaById={urgentMetaById}
        onClose={() => setActiveUrgentAction(null)}
      />

      <GoalTargetsModal
        open={isGoalModalOpen}
        monthLabel={monthLabel}
        targets={goalTargets}
        defaults={DEFAULT_GOALS}
        onSave={handleSaveGoalTargets}
        onClose={() => setIsGoalModalOpen(false)}
      />
    </AppLayout>
  );
}