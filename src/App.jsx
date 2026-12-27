import { useEffect, useState, useCallback } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Coins,
  FileWarning,
  HeartHandshake,
  RefreshCw,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { supabase } from './lib/supabaseClient';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/layout/AppLayout';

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
  const user = session?.user ?? null;

  const [activeGroup, setActiveGroup] = useState('Main Dashboard');
  const [activeNav, setActiveNav] = useState('dashboard');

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
        { count: membersCount, error: membersError },
      ] = await Promise.all([
        supabase
          .from('groups')
          .select('id, name, slug, sort_order, is_active', { count: 'exact' })
          .order('sort_order', { ascending: true }),
        supabase.from('units').select('*', { count: 'exact', head: true }),
        supabase.from('members').select('*', { count: 'exact', head: true }),
      ]);

      const coreError = groupsError || unitsError || membersError;
      if (coreError) throw coreError;

      // Optional future-phase tables (Phases 5–7): gracefully fallback to 0 if not created yet
      const [attRes, titheRes, lmsRes] = await Promise.allSettled([
        supabase.from('attendance_records').select('*', { count: 'exact', head: true }),
        supabase.from('tithe_records').select('*', { count: 'exact', head: true }),
        supabase.from('edulms_progress').select('*', { count: 'exact', head: true }),
      ]);

      const hasMissingTable = [attRes, titheRes, lmsRes].some(
        (r) => r.status === 'fulfilled' && r.value?.error
      );
      if (hasMissingTable) {
        setPendingModulesNotice(true);
      }

      const memberTotal = membersCount ?? 0;
      setGroups(groupsData || []);
      setMetrics({
        oneXAttendees: 0,
        fourXAttendees: 0,
        titheParticipants: 0,
        totalMembers: memberTotal,
        groupsCount: groupsCount ?? 0,
        unitsCount: unitsCount ?? 0,
        noWorshipCount: memberTotal,
        noTitheCount: memberTotal,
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

  const kpiCards = [
    {
      label: '1X Attendees',
      value: metrics.oneXAttendees,
      sub: 'Pending attendance table (Phase 5)',
      icon: Users,
      accent: '#1266D5',
    },
    {
      label: '4X Attendees',
      value: metrics.fourXAttendees,
      sub: 'Pending attendance table (Phase 5)',
      icon: CalendarCheck,
      accent: '#13B8B0',
    },
    {
      label: 'Tithe Participants',
      value: metrics.titheParticipants,
      sub: 'Pending tithe table (Phase 6)',
      icon: Coins,
      accent: '#F5A623',
    },
    {
      label: 'Total Members',
      value: metrics.totalMembers > 0 ? metrics.totalMembers : '180+ target',
      sub: `${metrics.groupsCount} groups · ${metrics.unitsCount} units`,
      icon: Users,
      accent: '#0A2348',
    },
  ];

  const attentionItems = [
    {
      title: 'No Worship Attendance',
      desc: 'Members without attendance this week.',
      count: metrics.noWorshipCount,
      icon: FileWarning,
      nav: 'attendance',
    },
    {
      title: 'No Tithe Record',
      desc: 'Members without tithe this week.',
      count: metrics.noTitheCount,
      icon: Coins,
      nav: 'tithes',
    },
    {
      title: 'No EduLMS Update',
      desc: 'Members without course update.',
      count: metrics.noEduLmsCount,
      icon: BookOpen,
      nav: 'edulms',
    },
  ];

  const urgentActions = [
    {
      title: 'Come & Encourage',
      subtitle: '(No Worship Attend)',
      color: '#1266D5',
      icon: Users,
      nav: 'attendance',
    },
    {
      title: 'Return to God',
      subtitle: '(No Tithes)',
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
      onSelectGroup={setActiveGroup}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
    >
      <div className="space-y-5">
        {/* Top Banner */}
        <section className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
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
        </section>

        {dataError && (
          <div className="rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-3 text-sm font-medium text-[#E5484D]">
            {dataError}
          </div>
        )}

        {pendingModulesNotice && !dataError && (
          <div className="rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 px-4 py-2.5 text-xs text-[var(--wt-text)]">
            Live org counts connected (`public.groups`, `public.units`, `public.members`). Attendance, Tithes, and EduLMS settlement tables will populate live metrics in Phases 5–7.
          </div>
        )}

        {/* Row 1: 4 KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map(({ label, value, sub, icon: Icon, accent }) => (
            <div
              key={label}
              className="flex items-center gap-4 rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-4 shadow-sm"
            >
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: accent }}
              >
                <Icon className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--wt-muted)]">{label}</p>
                <p className="text-2xl font-extrabold text-[var(--wt-navy)] dark:text-white">
                  {dataLoading ? '…' : value}
                </p>
                <p className="truncate text-[11px] text-[var(--wt-muted)]">{sub}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Row 2: Monthly Goal Progress + Currently Needs Attention */}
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
            <div className="mb-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[#E5484D]" />
              <h2 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                Currently Needs Attention
              </h2>
            </div>

            <div className="space-y-2.5">
              {attentionItems.map(({ title, desc, count, icon: Icon, nav }) => (
                <div
                  key={title}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--wt-primary)]" />
                    <div>
                      <p className="text-xs font-bold text-[var(--wt-text)]">
                        {title} ({count})
                      </p>
                      <p className="text-[11px] text-[var(--wt-muted)]">{desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveNav(nav)}
                    className="shrink-0 rounded-lg bg-[#E5484D]/15 px-2.5 py-1 text-[11px] font-semibold text-[#E5484D] transition hover:bg-[#E5484D]/25"
                  >
                    Review
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Row 3: Urgent Action */}
        <section className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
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

          <div className="grid gap-4 md:grid-cols-3">
            {urgentActions.map(({ title, subtitle, color, icon: Icon, nav }) => (
              <div
                key={title}
                className="flex flex-col items-center rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-5 text-center"
              >
                <div
                  className="mb-3 flex h-12 w-12 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: color }}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[var(--wt-navy)] dark:text-white">{title}</p>
                <p className="text-xs text-[var(--wt-muted)]">{subtitle}</p>
                <button
                  type="button"
                  onClick={() => setActiveNav(nav)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90"
                  style={{ backgroundColor: color }}
                >
                  View List
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppLayout>
  );
}