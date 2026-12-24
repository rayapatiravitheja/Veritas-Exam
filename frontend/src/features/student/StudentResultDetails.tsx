import { useEffect, useState } from 'react';
import { listAttemptGrades } from '../../services/gradingService';
import type { AttemptSummary } from '../../types/attempt';
import type { AttemptGrade } from '../../types/grading';
import { normalizeAuthError } from '../../utils/authValidation';
import { formatQuestionType } from '../../utils/examValidation';
import { formatScore } from '../../utils/gradingUtils';

interface StudentResultDetailsProps {
  attempt: AttemptSummary;
}

export function StudentResultDetails({ attempt }: StudentResultDetailsProps) {
  const [grades, setGrades] = useState<AttemptGrade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    listAttemptGrades(attempt.attemptId)
      .then((list) => {
        if (cancelled) return;
        const sorted = [...list].sort((a, b) => a.questionId.localeCompare(b.questionId));
        setGrades(sorted);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(normalizeAuthError(err, 'Could not load your grade breakdown.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt.attemptId]);

  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-800 tabular-nums">
        <span className="font-semibold">Published result breakdown</span>
        <span>
          Total: <span className="font-semibold">{formatScore(attempt.totalScore, attempt.maxPoints)}</span>
          {' · '}MCQ: {attempt.mcqScore ?? '—'}
          {' · '}Written: {attempt.writtenScore ?? '—'}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-xs text-slate-600">Loading grade breakdown…</p>
      ) : grades.length === 0 ? (
        <p className="text-xs text-slate-600">No per-question grade records are available yet.</p>
      ) : (
        <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-2">Question</th>
                <th scope="col" className="px-3 py-2">Type</th>
                <th scope="col" className="px-3 py-2">Score</th>
                <th scope="col" className="px-3 py-2">Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {grades.map((g, idx) => (
                <tr key={g.questionId}>
                  <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                    Q{idx + 1}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                    {formatQuestionType(g.type)}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-900 tabular-nums whitespace-nowrap">
                    {formatScore(g.pointsAwarded, g.maxPoints)}
                  </td>
                  <td className="px-3 py-2 text-slate-700">
                    {g.feedback.trim() ? g.feedback : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
