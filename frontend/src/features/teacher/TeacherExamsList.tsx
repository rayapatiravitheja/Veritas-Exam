import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listTeacherExams } from '../../services/examService';
import type { ExamStatus, ExamSummary } from '../../types/exam';
import { normalizeAuthError } from '../../utils/authValidation';
import { formatDuration, formatExamStatus } from '../../utils/examValidation';
import { useAuth } from '../auth/AuthContext';
import { CreateExamForm } from './CreateExamForm';

type StatusFilter = 'all' | ExamStatus;

function statusClasses(status: ExamStatus): string {
  switch (status) {
    case 'draft':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'published':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'closed':
      return 'bg-amber-50 text-amber-900 border-amber-200';
  }
}

export function TeacherExamsList() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const loadExams = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listTeacherExams(user.uid);
      setExams(list);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load your exams.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const query = search.trim().toLowerCase();
  const visible = exams.filter((e) => {
    if (filter !== 'all' && e.status !== filter) return false;
    if (query) {
      const hay = `${e.title} ${e.description}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
  const draftCount = exams.filter((e) => e.status === 'draft').length;
  const publishedCount = exams.filter((e) => e.status === 'published').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total exams</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">{exams.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Drafts</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">{draftCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Published</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900">{publishedCount}</p>
        </div>
      </div>

      {showCreate && (
        <CreateExamForm
          onCancel={() => setShowCreate(false)}
          onCreated={(examId) => {
            setShowCreate(false);
            void navigate(`/teacher/exams/${examId}`);
          }}
        />
      )}

      <section
        aria-labelledby="teacher-exams-heading"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="teacher-exams-heading" className="text-base font-semibold text-slate-900">
              Your exams
            </h2>
            <p className="text-sm text-slate-600">
              Create drafts, author questions and answer keys, and assign students.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label htmlFor="exam-search-input" className="sr-only">
              Search exams
            </label>
            <input
              id="exam-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exams…"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <label htmlFor="exam-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="exam-status-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as StatusFilter)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="all">All statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="closed">Closed</option>
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadExams()}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
            >
              New exam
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
          <p className="px-6 py-10 text-sm text-slate-600">Loading exams…</p>
        ) : visible.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              {exams.length === 0 ? 'No exams yet' : 'No exams match this filter'}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {exams.length === 0
                ? 'Create your first draft exam to start building questions.'
                : 'Change the status filter to view other exams.'}
            </p>
            {exams.length === 0 && !showCreate && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
              >
                Create your first exam
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {visible.map((exam) => (
              <div
                key={exam.id}
                className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Link
                      to={`/teacher/exams/${exam.id}`}
                      className="text-sm font-semibold text-slate-900 hover:underline underline-offset-2 truncate"
                    >
                      {exam.title}
                    </Link>
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${statusClasses(
                        exam.status
                      )}`}
                    >
                      {formatExamStatus(exam.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {formatDuration(exam.durationMinutes)} · {exam.questionCount} question
                    {exam.questionCount === 1 ? '' : 's'} ({exam.totalPoints} pts) ·{' '}
                    {exam.assignedStudentCount} assigned
                  </p>
                </div>
                <Link
                  to={`/teacher/exams/${exam.id}`}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 shrink-0"
                >
                  {exam.status === 'draft' ? 'Edit exam' : 'View exam'}
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
