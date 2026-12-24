import { useCallback, useEffect, useState } from 'react';
import { listExamAttemptsForTeacher } from '../../services/attemptService';
import {
  terminateStudentAttemptCall,
  warnStudentAttemptCall,
} from '../../services/proctoringService';
import type { AttemptStatus, AttemptSummary } from '../../types/attempt';
import { formatAttemptStatus } from '../../utils/attemptTimer';
import { normalizeAuthError } from '../../utils/authValidation';
import { validateTeacherActionMessage } from '../../utils/proctoringUtils';
import { useAuth } from '../auth/AuthContext';

interface ExamAttemptsPanelProps {
  examId: string;
}

function statusClasses(status: AttemptStatus): string {
  switch (status) {
    case 'in_progress':
      return 'bg-slate-100 text-slate-800 border-slate-300';
    case 'submitted':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'expired':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'terminated':
      return 'bg-red-50 text-red-800 border-red-200';
  }
}

function fmtDate(d: Date | null): string {
  if (!d) return '—';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

interface PendingAction {
  attemptId: string;
  studentName: string;
  mode: 'warn' | 'terminate';
}

export function ExamAttemptsPanel({ examId }: ExamAttemptsPanelProps) {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionText, setActionText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | AttemptStatus>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listExamAttemptsForTeacher(examId, user.uid);
      setAttempts(list);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load student attempts.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleConfirmAction = async () => {
    if (!pendingAction || submitting) return;
    const label = pendingAction.mode === 'warn' ? 'Warning message' : 'Termination reason';
    const check = validateTeacherActionMessage(actionText, label);
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      if (pendingAction.mode === 'warn') {
        await warnStudentAttemptCall({
          attemptId: pendingAction.attemptId,
          message: check.value,
        });
        setFeedback(`Warning sent to ${pendingAction.studentName}.`);
      } else {
        await terminateStudentAttemptCall({
          attemptId: pendingAction.attemptId,
          reason: check.value,
        });
        setFeedback(`Attempt terminated for ${pendingAction.studentName}.`);
      }
      setPendingAction(null);
      setActionText('');
      await load();
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not complete that action.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inProgressCount = attempts.filter((a) => a.status === 'in_progress').length;
  const submittedCount = attempts.filter((a) => a.status === 'submitted').length;
  const expiredCount = attempts.filter((a) => a.status === 'expired').length;
  const terminatedCount = attempts.filter((a) => a.status === 'terminated').length;
  const query = search.trim().toLowerCase();
  const filteredAttempts = attempts.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (query) {
      const hay = `${a.studentName} ${a.studentEmail}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">In progress</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{inProgressCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Submitted</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{submittedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Expired</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{expiredCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Terminated</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{terminatedCount}</p>
        </div>
      </div>

      {pendingAction && (
        <section
          role="region"
          aria-label={pendingAction.mode === 'warn' ? 'Send warning' : 'Terminate attempt'}
          className={`rounded-xl border p-5 space-y-3 ${
            pendingAction.mode === 'terminate'
              ? 'border-red-200 bg-red-50'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          <p className="text-sm font-medium text-slate-900">
            {pendingAction.mode === 'warn'
              ? `Send warning to ${pendingAction.studentName}`
              : `Terminate attempt for ${pendingAction.studentName}`}
          </p>
          <textarea
            rows={2}
            maxLength={500}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            placeholder={
              pendingAction.mode === 'warn'
                ? 'Example: Please remain on the exam tab and keep your camera visible.'
                : 'Example: Confirmed unauthorized device use after prior warning.'
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                setPendingAction(null);
                setActionText('');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirmAction()}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${
                pendingAction.mode === 'terminate'
                  ? 'bg-red-700 hover:bg-red-800'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {submitting
                ? 'Saving…'
                : pendingAction.mode === 'warn'
                ? 'Send warning'
                : 'Terminate attempt'}
            </button>
          </div>
        </section>
      )}

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Attempts ({filteredAttempts.length}
              {filteredAttempts.length !== attempts.length ? ` of ${attempts.length}` : ''})
            </h2>
            <p className="text-sm text-slate-600">
              One-time snapshot of student progress. Refresh to see latest updates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="attempts-search" className="sr-only">
              Search attempts by student
            </label>
            <input
              id="attempts-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student…"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <label htmlFor="attempts-status-filter" className="sr-only">
              Filter by attempt status
            </label>
            <select
              id="attempts-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AttemptStatus)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="all">All statuses</option>
              <option value="in_progress">In progress</option>
              <option value="submitted">Submitted</option>
              <option value="expired">Expired</option>
              <option value="terminated">Terminated</option>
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

        {feedback && (
          <div
            role="status"
            className="m-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
          >
            {feedback}
          </div>
        )}

        <div className="overflow-x-auto">
          {loading ? (
            <p className="px-6 py-8 text-sm text-slate-600">Loading attempts…</p>
          ) : attempts.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-600">No students have started this exam yet.</p>
          ) : filteredAttempts.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-600">No attempts match the current filters.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-6 py-3">Student</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Progress</th>
                  <th scope="col" className="px-4 py-3">Flags / Warnings</th>
                  <th scope="col" className="px-4 py-3">Started</th>
                  <th scope="col" className="px-6 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredAttempts.map((a) => (
                  <tr key={a.attemptId}>
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">
                        {a.studentName || 'Student'}
                      </div>
                      <div className="text-xs text-slate-500">{a.studentEmail}</div>
                      {a.status === 'terminated' && a.terminatedReason && (
                        <div className="mt-1 text-xs text-red-700">
                          Terminated: {a.terminatedReason}
                        </div>
                      )}
                      {a.status !== 'terminated' && a.lastWarningMessage && (
                        <div className="mt-1 text-xs text-amber-800">
                          Last warning: {a.lastWarningMessage}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${statusClasses(
                          a.status
                        )}`}
                      >
                        {formatAttemptStatus(a.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {a.savedCount} / {a.questionCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-700">
                      {a.violationCount} / {a.warningCount}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {fmtDate(a.startedAt)}
                    </td>
                    <td className="px-6 py-3 whitespace-nowrap">
                      {a.status === 'in_progress' ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setActionText('');
                              setPendingAction({
                                attemptId: a.attemptId,
                                studentName: a.studentName || a.studentEmail,
                                mode: 'warn',
                              });
                            }}
                            className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Warn
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setActionText('');
                              setPendingAction({
                                attemptId: a.attemptId,
                                studentName: a.studentName || a.studentEmail,
                                mode: 'terminate',
                              });
                            }}
                            className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            Terminate
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {a.submittedAt ? fmtDate(a.submittedAt) : '—'}
                        </span>
                      )}
                    </td>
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
