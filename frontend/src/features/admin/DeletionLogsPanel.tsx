import { useCallback, useEffect, useState } from 'react';
import {
  listClientErrorLogs,
  listDataDeletionLogs,
} from '../../services/gradingService';
import type { ClientErrorLog, DataDeletionLog } from '../../types/grading';
import { normalizeAuthError } from '../../utils/authValidation';

function formatTimestamp(date: Date | null): string {
  if (!date) return 'Pending';
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function DeletionLogsPanel() {
  const [deletions, setDeletions] = useState<DataDeletionLog[]>([]);
  const [errors, setErrors] = useState<ClientErrorLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [delList, errList] = await Promise.all([
        listDataDeletionLogs(),
        listClientErrorLogs(),
      ]);
      setDeletions(delList);
      setErrors(errList);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load operational logs.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Data deletion receipts
            </h2>
            <p className="text-sm text-slate-600">
              Anonymous SHA-256 receipts written by scripts/delete-student-data.mjs (latest 100).
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Refresh
          </button>
        </div>

        {error && (
          <div role="alert" className="m-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <p className="px-6 py-8 text-sm text-slate-600">Loading deletion receipts…</p>
          ) : deletions.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-600">No data deletion receipts recorded.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3">Time</th>
                  <th scope="col" className="px-4 py-3">Ticket</th>
                  <th scope="col" className="px-6 py-3">Hashed UID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {deletions.map((d) => (
                  <tr key={d.id}>
                    <td className="px-6 py-3 whitespace-nowrap text-slate-600">
                      {formatTimestamp(d.at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{d.ticket}</td>
                    <td className="px-6 py-3 font-mono text-xs text-slate-600">{d.hashedUid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Client error reports
          </h2>
          <p className="text-sm text-slate-600">
            Redacted runtime error reports submitted via reportClientError (latest 100).
          </p>
        </div>
        <div className="overflow-x-auto">
          {loading ? (
            <p className="px-6 py-8 text-sm text-slate-600">Loading error reports…</p>
          ) : errors.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-600">No client error reports recorded.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3">Time</th>
                  <th scope="col" className="px-4 py-3">Route</th>
                  <th scope="col" className="px-6 py-3">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {errors.map((e) => (
                  <tr key={e.id}>
                    <td className="px-6 py-3 whitespace-nowrap text-slate-600">
                      {formatTimestamp(e.at)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{e.route}</td>
                    <td className="px-6 py-3 text-slate-700">{e.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
