import { useCallback, useEffect, useState } from 'react';
import { listRoleAuditLogsForAdmin } from '../../services/authService';
import type { RoleAuditLog } from '../../types/auth';
import { formatRoleLabel, normalizeAuthError } from '../../utils/authValidation';

interface AuditLogsPanelProps {
  refreshKey: number;
}

function formatTimestamp(date: Date | null): string {
  if (!date) return 'Pending';
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AuditLogsPanel({ refreshKey }: AuditLogsPanelProps) {
  const [logs, setLogs] = useState<RoleAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listRoleAuditLogsForAdmin();
      setLogs(items);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, refreshKey]);

  const query = search.trim().toLowerCase();
  const visibleLogs = query
    ? logs.filter((entry) =>
        `${entry.actorUid} ${entry.targetUid} ${entry.from.role} ${entry.from.status} ${entry.to.role} ${entry.to.status} ${entry.reason}`
          .toLowerCase()
          .includes(query)
      )
    : logs;

  return (
    <section
      aria-labelledby="audit-logs-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="audit-logs-heading" className="text-base font-semibold text-slate-900">
            Role audit log ({visibleLogs.length}
            {visibleLogs.length !== logs.length ? ` of ${logs.length}` : ''})
          </h2>
          <p className="text-sm text-slate-600">
            Read-only record of role and account status changes (latest 100 entries).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="audit-search" className="sr-only">
            Search audit logs
          </label>
          <input
            id="audit-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search UID, role, or reason…"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
          <button
            type="button"
            onClick={() => void loadLogs()}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="m-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-600">Loading audit logs…</p>
        ) : logs.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No role changes have been recorded yet.</p>
        ) : visibleLogs.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No audit entries match your search.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-6 py-3">Time</th>
                <th scope="col" className="px-4 py-3">Actor UID</th>
                <th scope="col" className="px-4 py-3">Target UID</th>
                <th scope="col" className="px-4 py-3">Change</th>
                <th scope="col" className="px-6 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-6 py-3 whitespace-nowrap text-slate-600">
                    {formatTimestamp(entry.at)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{entry.actorUid}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{entry.targetUid}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-900">
                    {formatRoleLabel(entry.from.role)} ({entry.from.status})
                    <span className="mx-1.5 text-slate-400">→</span>
                    {formatRoleLabel(entry.to.role)} ({entry.to.status})
                  </td>
                  <td className="px-6 py-3 text-slate-600">
                    {entry.reason || <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
