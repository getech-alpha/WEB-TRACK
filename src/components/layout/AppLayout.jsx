import { useState } from 'react';
import {
  Bell,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  PlusCircle,
  Settings,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import WebTrackLogo from '../WebTrackLogo';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

const GROUP_TABS = [
  'Main Dashboard',
  'Overall',
  'Male Adult',
  'Female Adult',
  'Male Youth',
  'Female Youth',
  'Male Highschool',
  'Female Highschool',
  'Elementary Preschool',
];

const DRAWER_ACTIONS = [
  { id: 'add-member', label: 'Add Member', desc: 'Register a new member', icon: PlusCircle },
  { id: 'update-records', label: 'Update Records', desc: 'Edit member information', icon: Users },
  { id: 'notifications', label: 'Notifications', desc: 'Review pending updates', icon: Bell },
  { id: 'settings', label: 'Settings', desc: 'System preferences', icon: Settings },
  { id: 'profile', label: 'Profile', desc: 'Account and role', icon: User },
];

const BOTTOM_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'add', label: 'Add', icon: PlusCircle },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'profile', label: 'Profile', icon: User },
];

export default function AppLayout({
  children,
  activeGroup = 'Main Dashboard',
  onSelectGroup,
  activeNav = 'dashboard',
  onSelectNav,
}) {
  const { profile, assignments, signOut } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const primaryRole = assignments?.[0]?.role || profile?.role || 'member';

  const handleGroupClick = (group) => {
    onSelectGroup?.(group);
    setMobileMenuOpen(false);
  };

  const handleNavClick = (navId) => {
    onSelectNav?.(navId);
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    try {
      setSigningOut(true);
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--wt-bg)] text-[var(--wt-text)] transition-colors">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--wt-border)] bg-[var(--wt-nav)]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <div className="hidden sm:block">
              <WebTrackLogo variant="horizontal" size="md" />
            </div>
            <div className="sm:hidden">
              <WebTrackLogo variant="mark" size="md" />
            </div>
          </div>

          {/* Desktop Group Navigation */}
          <nav
            aria-label="Organizational groups"
            className="hidden items-center gap-1 overflow-x-auto lg:flex"
          >
            {GROUP_TABS.map((group) => {
              const active = activeGroup === group;
              return (
                <button
                  key={group}
                  type="button"
                  onClick={() => handleGroupClick(group)}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[var(--wt-primary)] text-white shadow-sm'
                      : 'text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Light Mode' : 'Dark Mode'}
            >
              {isDark ? <Sun className="h-4 w-4 text-[#F5A623]" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className="hidden h-10 w-10 items-center justify-center rounded-xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] hover:border-[var(--wt-primary)] md:inline-flex"
              aria-label="Toggle info drawer"
              title={drawerOpen ? 'Hide Panel' : 'Show Panel'}
            >
              {drawerOpen ? (
                <PanelRightClose className="h-4 w-4" />
              ) : (
                <PanelRightOpen className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A2348] px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60 dark:bg-[var(--wt-primary)]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{signingOut ? 'Signing out...' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Tablet & Mobile Scrollable Group Strip */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[var(--wt-border)] px-4 py-2 lg:hidden">
          {GROUP_TABS.map((group) => {
            const active = activeGroup === group;
            return (
              <button
                key={group}
                type="button"
                onClick={() => handleGroupClick(group)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[var(--wt-primary)] text-white'
                    : 'border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-muted)]'
                }`}
              >
                {group}
              </button>
            );
          })}
        </div>
      </header>

      {/* Mobile Slide-Down Drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-[var(--wt-border)] bg-[var(--wt-card)] px-4 py-4 lg:hidden">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">{profile?.full_name || 'Authenticated User'}</p>
              <p className="text-xs text-[var(--wt-muted)]">
                WATV ID: {profile?.watv_id || '—'} · Role: {primaryRole}
              </p>
            </div>
            <LayoutDashboard className="h-5 w-5 text-[var(--wt-primary)]" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DRAWER_ACTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className="flex items-center gap-2 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2.5 text-left text-xs font-semibold"
              >
                <Icon className="h-4 w-4 text-[var(--wt-primary)]" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content + Optional Right Info Drawer */}
      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 pb-24 sm:px-6 lg:pb-8">
        <main className="min-w-0 flex-1">{children}</main>

        {drawerOpen && (
          <aside className="hidden w-72 shrink-0 md:block">
            <div className="sticky top-24 overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] shadow-sm transition-colors">
              <div className="flex items-center justify-between border-b border-[var(--wt-border)] px-4 py-4">
                <div className="flex items-center gap-3">
                  <WebTrackLogo variant="mark" size="sm" />
                  <div>
                    <p className="text-sm font-bold tracking-wide text-[var(--wt-navy)]">
                      WEB TRACK
                    </p>
                    <p className="text-[11px] text-[var(--wt-muted)]">WMSCOG Management</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
                  aria-label="Close info panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5 p-3">
                {DRAWER_ACTIONS.map(({ id, label, desc, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavClick(id)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[var(--wt-bg)]"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--wt-primary)]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--wt-text)]">
                        {label}
                      </p>
                      <p className="truncate text-[11px] text-[var(--wt-muted)]">{desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="border-t border-[var(--wt-border)] px-4 py-3 text-center">
                <p className="text-xs font-semibold text-[var(--wt-navy)]">
                  Unity in Zion as One Body
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--wt-muted)]">
                  {profile?.watv_id || '—'} · {primaryRole}
                </p>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Navigation (Mobile / Compact Bar) */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--wt-border)] bg-[var(--wt-nav)]/95 backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
          {BOTTOM_NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeNav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  active ? 'text-[var(--wt-primary)]' : 'text-[var(--wt-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}