import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { formatRoleLabel } from '../utils/authValidation';
import { getRoleAccent } from '../utils/theme';

interface AppShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

interface NavItem {
  label: string;
  to: string;
  icon: 'dashboard' | 'users' | 'audit' | 'deletion' | 'errors' | 'exams';
}

function getNavItems(role: string | null): NavItem[] {
  if (role === 'admin') {
    return [
      { label: 'Dashboard', to: '/admin', icon: 'dashboard' },
      { label: 'Users & Roles', to: '/admin#users', icon: 'users' },
      { label: 'Audit Logs', to: '/admin#audit-logs', icon: 'audit' },
      { label: 'Deletion Receipts', to: '/admin#deletions', icon: 'deletion' },
      { label: 'Error Reports', to: '/admin#errors', icon: 'errors' },
    ];
  }
  if (role === 'teacher') {
    return [{ label: 'My Exams', to: '/teacher', icon: 'exams' }];
  }
  if (role === 'student') {
    return [{ label: 'My Exams', to: '/student', icon: 'exams' }];
  }
  return [];
}

function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (icon) {
    case 'dashboard':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'users':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'audit':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case 'deletion':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case 'errors':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      );
    case 'exams':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
  }
}

export function AppShell({ title, subtitle, children }: AppShellProps) {
  const { user, profile, role, signOut } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const navItems = getNavItems(role);
  const accent = getRoleAccent(role);

  const displayName = profile?.name || user?.displayName || user?.email || 'User';
  const displayEmail = user?.email || '';

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
        {/* Vertical Collapsible Sidebar */}
        <aside
          className={`${
            collapsed ? 'md:w-20' : 'md:w-64'
          } w-full bg-white dark:bg-slate-900 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between shrink-0 transition-all duration-200`}
        >
          <div>
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              {!collapsed && (
                <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                  <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-bold ${accent.badge}`}>
                    V
                  </span>
                  <span>Veritas Exam</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden md:inline-flex p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>
            </div>

            {navItems.length > 0 && (
              <div className="p-3">
                {!collapsed && (
                  <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Main Menu
                  </p>
                )}
                <nav aria-label="Main navigation" className="flex md:flex-col gap-1 overflow-x-auto">
                  {navItems.map((item) => {
                    const currentFull = `${location.pathname}${location.hash}`;
                    const itemActive =
                      role === 'admin'
                        ? item.to === '/admin'
                          ? currentFull === '/admin' || currentFull === '/admin#dashboard'
                          : currentFull === item.to
                        : undefined;

                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/admin' || item.to === '/teacher' || item.to === '/student'}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) => {
                          const active = itemActive !== undefined ? itemActive : isActive;
                          return `flex items-center gap-3 px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors ${
                            active
                              ? accent.activeNav
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                          }`;
                        }}
                      >
                        <NavIcon icon={item.icon} />
                        {!collapsed && <span>{item.label}</span>}
                      </NavLink>
                    );
                  })}
                </nav>
              </div>
            )}

            <div className="px-3 pb-3">
              {!collapsed && (
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  System
                </p>
              )}
              <button
                type="button"
                onClick={() => setDarkMode((d) => !d)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                {!collapsed && <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>}
              </button>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            {!collapsed && (
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${accent.avatar}`}>
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{displayName}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {role ? formatRoleLabel(role) : ''} {displayEmail ? `· ${displayEmail}` : ''}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              {collapsed ? 'Exit' : 'Sign out'}
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0 max-w-6xl mx-auto w-full px-6 py-8">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>}
          </div>
          {children}
        </main>
      </div>

      {/* Sign Out Confirmation Dialog */}
      {confirmSignOut && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-lg max-w-sm w-full p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Sign out?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Are you sure you want to sign out of Veritas Exam?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSignOut(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmSignOut(false);
                  void signOut();
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
