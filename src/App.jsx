import { useState } from 'react';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/layout/AppLayout';

export default function App() {
  const { session, profile, assignments, loading } = useAuth();
  const [activeGroup, setActiveGroup] = useState('Main Dashboard');
  const [activeNav, setActiveNav] = useState('dashboard');

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--wt-bg)] text-[var(--wt-text)]">
        <p className="text-sm font-medium">Loading WEB TRACK session...</p>
      </div>
    );
  }

  if (!session || !profile) {
    return <LoginPage />;
  }

  const primaryRole = assignments?.[0]?.role || profile?.role || 'member';

  return (
    <AppLayout
      activeGroup={activeGroup}
      onSelectGroup={setActiveGroup}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
    >
      <section className="space-y-4">
        <div className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--wt-primary)]">
            {activeGroup} · {activeNav}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[var(--wt-navy)]">
            Welcome to WEB TRACK!
          </h1>
          <p className="mt-1 text-sm text-[var(--wt-muted)]">
            Together in Faith, United in Service
          </p>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5">
              <dt className="text-xs text-[var(--wt-muted)]">WATV ID</dt>
              <dd className="mt-0.5 font-semibold">{profile.watv_id}</dd>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5">
              <dt className="text-xs text-[var(--wt-muted)]">Name</dt>
              <dd className="mt-0.5 font-semibold">{profile.full_name || 'System Admin'}</dd>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5">
              <dt className="text-xs text-[var(--wt-muted)]">Role</dt>
              <dd className="mt-0.5 font-semibold">{primaryRole}</dd>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-3.5">
              <dt className="text-xs text-[var(--wt-muted)]">Status</dt>
              <dd className="mt-0.5 font-semibold">
                {profile.is_active ? 'Active' : 'Inactive'}
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </AppLayout>
  );
}