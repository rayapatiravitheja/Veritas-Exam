import { useCallback, useEffect, useState } from 'react';
import {
  getSnapshotDownloadUrl,
  listExamViolationsForTeacher,
  reviewProctoringViolationCall,
} from '../../services/proctoringService';
import type {
  ProctoringViolation,
  ViolationReviewStatus,
  ViolationSeverity,
} from '../../types/proctoring';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  filterProctoringViolations,
  formatReviewStatus,
  formatSeverity,
  formatViolationType,
} from '../../utils/proctoringUtils';
import { useAuth } from '../auth/AuthContext';

interface ProctoringAlertsPanelProps {
  examId: string;
}

function severityBadge(severity: ViolationSeverity): string {
  switch (severity) {
    case 'high':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'medium':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'low':
      return 'bg-slate-100 text-slate-700 border-slate-300';
  }
}

function reviewBadge(review: ViolationReviewStatus): string {
  switch (review) {
    case 'confirmed':
      return 'bg-red-50 text-red-800 border-red-200';
    case 'dismissed':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'pending':
      return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

export function ProctoringAlertsPanel({ examId }: ProctoringAlertsPanelProps) {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<ProctoringViolation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [snapshotUrls, setSnapshotUrls] = useState<Record<string, string>>({});
  const [loadingSnapId, setLoadingSnapId] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'all' | ViolationReviewStatus>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | ViolationSeverity>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listExamViolationsForTeacher(examId, user.uid);
      setAlerts(list);
      setNotes((prev) => {
        const next = { ...prev };
        for (const a of list) {
          if (next[a.violationId] === undefined) {
            next[a.violationId] = a.reviewNote;
          }
        }
        return next;
      });
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load proctoring alerts.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLoadSnapshot = async (alert: ProctoringViolation) => {
    if (!alert.snapshotPath || loadingSnapId) return;
    setLoadingSnapId(alert.violationId);
    setError(null);
    try {
      const url = await getSnapshotDownloadUrl(alert.snapshotPath);
      setSnapshotUrls((prev) => ({ ...prev, [alert.violationId]: url }));
    } catch (err) {
      setError(normalizeAuthError(err, 'Snapshot could not be loaded or has expired.'));
    } finally {
      setLoadingSnapId(null);
    }
  };

  const handleDecision = async (
    alert: ProctoringViolation,
    review: 'dismissed' | 'confirmed'
  ) => {
    if (busyId) return;
    setBusyId(alert.violationId);
    setError(null);
    try {
      const note = (notes[alert.violationId] ?? '').trim();
      await reviewProctoringViolationCall({
        attemptId: alert.attemptId,
        violationId: alert.violationId,
        review,
        reviewNote: note,
      });
      await load();
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not save your review decision.'));
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = alerts.filter((a) => a.review === 'pending').length;
  const confirmedCount = alerts.filter((a) => a.review === 'confirmed').length;
  const dismissedCount = alerts.filter((a) => a.review === 'dismissed').length;
  const highCount = alerts.filter((a) => a.severity === 'high').length;
  const filteredAlerts = filterProctoringViolations(alerts, {
    review: reviewFilter,
    severity: severityFilter,
    search,
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Pending</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Confirmed</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{confirmedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Dismissed</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{dismissedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">High severity</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{highCount}</p>
        </div>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Flagged events ({filteredAlerts.length}
              {filteredAlerts.length !== alerts.length ? ` of ${alerts.length}` : ''})
            </h2>
            <p className="text-sm text-slate-600">
              Flags never penalize students automatically. Dismiss false positives or confirm real
              concerns.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="alerts-search" className="sr-only">
              Search alerts by student or message
            </label>
            <input
              id="alerts-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or note…"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <label htmlFor="alerts-review-filter" className="sr-only">
              Filter by review status
            </label>
            <select
              id="alerts-review-filter"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value as 'all' | ViolationReviewStatus)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="all">All reviews</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="dismissed">Dismissed</option>
            </select>
            <label htmlFor="alerts-severity-filter" className="sr-only">
              Filter by severity
            </label>
            <select
              id="alerts-severity-filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | ViolationSeverity)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="all">All severities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="m-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-600">Loading flagged events…</p>
        ) : alerts.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No events have been flagged for this exam.</p>
        ) : filteredAlerts.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">
            No flagged events match the current filters.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {filteredAlerts.map((alert) => {
              const snapUrl = snapshotUrls[alert.violationId];
              const isBusy = busyId === alert.violationId;
              return (
                <li key={`${alert.attemptId}-${alert.violationId}`} className="p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {alert.studentName || 'Student'}
                        </span>
                        <span className="text-xs text-slate-500">{alert.studentEmail}</span>
                      </div>
                      <p className="text-sm text-slate-800 font-medium">
                        {formatViolationType(alert.type)}
                      </p>
                      <p className="text-sm text-slate-600">{alert.message}</p>
                      <p className="text-xs text-slate-500">
                        {alert.createdAt
                          ? alert.createdAt.toLocaleString(undefined, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })
                          : 'Time pending'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${severityBadge(
                          alert.severity
                        )}`}
                      >
                        {formatSeverity(alert.severity)}
                      </span>
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${reviewBadge(
                          alert.review
                        )}`}
                      >
                        {formatReviewStatus(alert.review)}
                      </span>
                    </div>
                  </div>

                  {alert.snapshotPath && !alert.snapshotPurged && (
                    <div>
                      {snapUrl ? (
                        <img
                          src={snapUrl}
                          alt={`Snapshot captured during ${formatViolationType(alert.type)}`}
                          className="max-w-xs rounded-lg border border-slate-200 bg-slate-50"
                        />
                      ) : (
                        <button
                          type="button"
                          disabled={loadingSnapId === alert.violationId}
                          onClick={() => void handleLoadSnapshot(alert)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {loadingSnapId === alert.violationId
                            ? 'Loading snapshot…'
                            : 'View snapshot'}
                        </button>
                      )}
                    </div>
                  )}

                  {alert.snapshotPurged && (
                    <p className="text-xs text-slate-500">No snapshot retained for this event.</p>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label
                        htmlFor={`note-${alert.violationId}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Review note (optional)
                      </label>
                      <input
                        id={`note-${alert.violationId}`}
                        type="text"
                        maxLength={500}
                        value={notes[alert.violationId] ?? ''}
                        onChange={(e) =>
                          setNotes((prev) => ({
                            ...prev,
                            [alert.violationId]: e.target.value,
                          }))
                        }
                        placeholder="Add context for your decision"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(alert, 'dismissed')}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecision(alert, 'confirmed')}
                        className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
