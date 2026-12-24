import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AdminUsersPanel } from '../features/admin/AdminUsersPanel';
import { AuditLogsPanel } from '../features/admin/AuditLogsPanel';
import { DeletionLogsPanel } from '../features/admin/DeletionLogsPanel';
import { listRoleAuditLogsForAdmin, listUsersForAdmin } from '../services/authService';
import { listClientErrorLogs } from '../services/gradingService';
import type { RoleAuditLog, UserProfile } from '../types/auth';
import type { ClientErrorLog } from '../types/grading';
import { STATUS_BADGES } from '../utils/theme';

export function AdminPage() {
  const { hash } = useLocation();
  const activeTab =
    hash === '#users' || hash === '#audit-logs' || hash === '#deletions' || hash === '#errors'
      ? hash
      : '#dashboard';
  const [auditRefreshKey, setAuditRefreshKey] = useState(0);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<RoleAuditLog[]>([]);
  const [errorLogs, setErrorLogs] = useState<ClientErrorLog[]>([]);
  const [errorSearch, setErrorSearch] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const [u, a, e] = await Promise.all([
        listUsersForAdmin(),
        listRoleAuditLogsForAdmin(),
        listClientErrorLogs(),
      ]);
      setUsers(u);
      setAuditLogs(a);
      setErrorLogs(e);
    } catch {
      // Individual panels handle and display their own errors.
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview, auditRefreshKey]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      setAuditRefreshKey((k) => k + 1);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [autoRefresh]);

  const activeUsersCount = users.filter((u) => u.status === 'active').length;
  const filteredErrors = errorLogs.filter((err) => {
    const q = errorSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      err.id.toLowerCase().includes(q) ||
      err.message.toLowerCase().includes(q) ||
      err.route.toLowerCase().includes(q)
    );
  });

  const tabMeta: Record<string, { title: string; subtitle: string }> = {
    '#dashboard': {
      title: 'Dashboard',
      subtitle: 'Welcome back, Administrator. Here is your system overview.',
    },
    '#users': {
      title: 'Users & Roles',
      subtitle: 'Manage registered accounts, roles, and account statuses.',
    },
    '#audit-logs': {
      title: 'Audit Logs',
      subtitle: 'Immutable record of role and account status changes.',
    },
    '#deletions': {
      title: 'Deletion Receipts',
      subtitle: 'Anonymous SHA-256 receipts for deleted student data.',
    },
    '#errors': {
      title: 'Error Reports',
      subtitle: 'Redacted client error reports.',
    },
  };
  const currentMeta = tabMeta[activeTab] ?? tabMeta['#dashboard'];

  return (
    <AppShell
      title={currentMeta?.title ?? 'Dashboard'}
      subtitle={currentMeta?.subtitle ?? 'Welcome back, Administrator. Here is your system overview.'}
    >
      <div className="space-y-6">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {errorLogs.length > 0 && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium ${STATUS_BADGES.error}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400" />
                {errorLogs.length} error report{errorLogs.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded border-slate-300"
              />
              Auto-refresh (60s)
            </label>
            <button
              type="button"
              onClick={() => setAuditRefreshKey((k) => k + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Refresh all
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards & Recent Activity (Dashboard only) */}
        {activeTab === '#dashboard' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Users</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-white">{users.length}</p>
                <p className="mt-1 text-xs text-slate-500">Registered accounts</p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Active Users</p>
                <p className="mt-2 text-3xl font-semibold text-emerald-600">{activeUsersCount}</p>
                <p className="mt-1 text-xs text-slate-500">Currently enabled accounts</p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Audit Events</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900 dark:text-white">{auditLogs.length}</p>
                <p className="mt-1 text-xs text-slate-500">Recorded role changes</p>
              </div>
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Error Reports</p>
                <p className="mt-2 text-3xl font-semibold text-rose-600">{errorLogs.length}</p>
                <p className="mt-1 text-xs text-slate-500">Redacted client errors</p>
              </div>
            </div>

            <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Administrative Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Latest role and account status changes</p>
              {auditLogs.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No recent activity available.</p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                  {auditLogs.slice(0, 5).map((log) => (
                    <li key={log.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <span className="font-medium text-slate-900 dark:text-white">{log.targetUid}</span>{' '}
                        <span className="text-slate-500">
                          changed from {log.from.role} ({log.from.status}) to{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {log.to.role} ({log.to.status})
                          </strong>
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {log.at ? log.at.toLocaleString() : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {/* User Management */}
        {activeTab === '#users' && (
          <div id="users">
            <AdminUsersPanel onRoleChanged={() => setAuditRefreshKey((k) => k + 1)} />
          </div>
        )}

        {/* Audit Logs */}
        {activeTab === '#audit-logs' && (
          <div id="audit-logs">
            <AuditLogsPanel refreshKey={auditRefreshKey} />
          </div>
        )}

        {/* Deletion Receipts */}
        {activeTab === '#deletions' && (
          <div id="deletions">
            <DeletionLogsPanel />
          </div>
        )}

        {/* Error Reports */}
        {activeTab === '#errors' && (
          <section
            id="errors"
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4"
          >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Error Reports ({filteredErrors.length})
              </h2>
              <p className="text-xs text-slate-500">
                Redacted client error details (tokens and credentials are stripped).
              </p>
            </div>
            <input
              type="search"
              value={errorSearch}
              onChange={(e) => setErrorSearch(e.target.value)}
              placeholder="Search error ID, message, or route..."
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          {filteredErrors.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No client error reports recorded.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Error ID</th>
                    <th className="py-2 pr-4">Message</th>
                    <th className="py-2 pr-4">Route</th>
                    <th className="py-2">Reported At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredErrors.map((err) => (
                    <tr key={err.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{err.id.slice(0, 8)}</td>
                      <td className="py-2.5 pr-4 text-slate-800 dark:text-slate-200">{err.message}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">{err.route || '—'}</td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {err.at ? err.at.toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        )}
      </div>
    </AppShell>
  );
}
