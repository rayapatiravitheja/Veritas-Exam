import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../features/auth/AuthContext';
import { StudentResultDetails } from '../features/student/StudentResultDetails';
import { listStudentAttempts } from '../services/attemptService';
import {
  getStudentAccommodationForExam,
  listStudentAssignedExams,
} from '../services/examService';
import { listStudentVerifications } from '../services/verificationService';
import type { AttemptSummary } from '../types/attempt';
import type { StudentAccommodation, StudentAssignedExam } from '../types/exam';
import type { VerificationRecord } from '../types/verification';
import { formatAttemptStatus } from '../utils/attemptTimer';
import { normalizeAuthError } from '../utils/authValidation';
import {
  formatAccommodationLabels,
  formatDuration,
  formatExamStatus,
} from '../utils/examValidation';
import { formatScore } from '../utils/gradingUtils';
import { formatVerificationStatus } from '../utils/verificationValidation';

function formatWindow(exam: StudentAssignedExam): string | null {
  if (!exam.opensAt && !exam.closesAt) return null;
  const opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
  if (exam.opensAt && exam.closesAt) {
    return `${exam.opensAt.toLocaleString(undefined, opts)} – ${exam.closesAt.toLocaleString(
      undefined,
      opts
    )}`;
  }
  if (exam.opensAt) return `Opens ${exam.opensAt.toLocaleString(undefined, opts)}`;
  return `Closes ${exam.closesAt?.toLocaleString(undefined, opts)}`;
}

export function StudentPage() {
  const { user } = useAuth();
  const [exams, setExams] = useState<StudentAssignedExam[]>([]);
  const [attemptsByExam, setAttemptsByExam] = useState<Map<string, AttemptSummary>>(new Map());
  const [verificationsByExam, setVerificationsByExam] = useState<Map<string, VerificationRecord>>(
    new Map()
  );
  const [accommodationsByExam, setAccommodationsByExam] = useState<
    Map<string, StudentAccommodation>
  >(new Map());
  const [expandedResultExamId, setExpandedResultExamId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAssigned = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [items, attempts, verifications] = await Promise.all([
        listStudentAssignedExams(user.uid),
        listStudentAttempts(user.uid),
        listStudentVerifications(user.uid),
      ]);
      const accEntries = await Promise.all(
        items.map(async (exam) => {
          const acc = await getStudentAccommodationForExam(exam.examId, user.uid).catch(
            () => null
          );
          return [exam.examId, acc] as const;
        })
      );
      setExams(items);
      const aMap = new Map<string, AttemptSummary>();
      for (const a of attempts) {
        aMap.set(a.examId, a);
      }
      setAttemptsByExam(aMap);
      const vMap = new Map<string, VerificationRecord>();
      for (const v of verifications) {
        vMap.set(v.examId, v);
      }
      setVerificationsByExam(vMap);
      const accMap = new Map<string, StudentAccommodation>();
      for (const [eId, acc] of accEntries) {
        if (acc) accMap.set(eId, acc);
      }
      setAccommodationsByExam(accMap);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load your assigned exams.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAssigned();
  }, [loadAssigned]);

  return (
    <AppShell
      title="My exams"
      subtitle="Published and closed exams assigned to your account."
    >
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Assigned exams</h2>
          <button
            type="button"
            onClick={() => void loadAssigned()}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Refresh
          </button>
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
          <p className="px-6 py-8 text-sm text-slate-600">Loading assigned exams…</p>
        ) : exams.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No assigned exams yet</p>
            <p className="mt-1 text-sm text-slate-600">
              Exams will appear here once a teacher assigns and publishes them.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {exams.map((exam) => {
              const attempt = attemptsByExam.get(exam.examId);
              const verification = verificationsByExam.get(exam.examId);
              const accommodationLabels = formatAccommodationLabels(
                accommodationsByExam.get(exam.examId)
              );
              const windowText = formatWindow(exam);
              const canOpen =
                (attempt && attempt.status === 'in_progress') ||
                (!attempt && exam.status === 'published');
              const isResultExpanded = expandedResultExamId === exam.examId;

              return (
                <li key={exam.examId} className="px-6 py-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-sm font-semibold text-slate-900">{exam.title}</h3>
                        <span
                          className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${
                            exam.status === 'published'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}
                        >
                          {formatExamStatus(exam.status)}
                        </span>
                        {verification && (
                          <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                            ID: {formatVerificationStatus(verification.status)}
                          </span>
                        )}
                        {attempt && (
                          <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {formatAttemptStatus(attempt.status)}
                          </span>
                        )}
                        {attempt?.published && (
                          <span className="inline-flex items-center rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-900 tabular-nums">
                            Score: {formatScore(attempt.totalScore, attempt.maxPoints)}
                          </span>
                        )}
                        {accommodationLabels.map((label) => (
                          <span
                            key={label}
                            className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-900"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      {exam.description && (
                        <p className="mt-1 text-sm text-slate-600">{exam.description}</p>
                      )}
                      <p className="mt-2 text-xs text-slate-500">
                        {formatDuration(exam.durationMinutes)} · {exam.questionCount} question
                        {exam.questionCount === 1 ? '' : 's'} ({exam.totalPoints} pts)
                        {windowText ? ` · ${windowText}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {attempt?.published && (
                        <button
                          type="button"
                          aria-expanded={isResultExpanded}
                          onClick={() =>
                            setExpandedResultExamId((prev) =>
                              prev === exam.examId ? null : exam.examId
                            )
                          }
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {isResultExpanded ? 'Hide results' : 'View results'}
                        </button>
                      )}
                      {exam.status === 'published' && (
                        <Link
                          to={`/student/exams/${exam.examId}/verify`}
                          className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Identity check
                        </Link>
                      )}
                      {canOpen && (
                        <Link
                          to={`/student/exams/${exam.examId}/attempt`}
                          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                        >
                          {attempt?.status === 'in_progress' ? 'Resume exam' : 'Start exam'}
                        </Link>
                      )}
                    </div>
                  </div>
                  {attempt?.published && isResultExpanded && (
                    <StudentResultDetails attempt={attempt} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
