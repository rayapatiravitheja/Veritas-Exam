import { useCallback, useEffect, useState } from 'react';
import { listExamAttemptsForTeacher } from '../../services/attemptService';
import {
  autoGradeAttemptMcqsCall,
  gradeWrittenResponseCall,
  listAttemptGrades,
  listAttemptResponses,
  publishAttemptResultsCall,
} from '../../services/gradingService';
import type { AttemptResponseItem, AttemptSummary } from '../../types/attempt';
import type { ExamQuestionWithKey } from '../../types/exam';
import type { AttemptGrade } from '../../types/grading';
import { formatAttemptStatus } from '../../utils/attemptTimer';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  buildGradesCsv,
  formatScore,
  isAttemptGradable,
  validateWrittenScoreInput,
} from '../../utils/gradingUtils';
import { useAuth } from '../auth/AuthContext';

interface GradingPanelProps {
  examId: string;
  questions: ExamQuestionWithKey[];
}

export function GradingPanel({ examId, questions }: GradingPanelProps) {
  const { user } = useAuth();
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [responses, setResponses] = useState<Map<string, AttemptResponseItem>>(new Map());
  const [grades, setGrades] = useState<Map<string, AttemptGrade>>(new Map());
  const [scoreDrafts, setScoreDrafts] = useState<Record<string, string>>({});
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAttempts = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listExamAttemptsForTeacher(examId, user.uid);
      setAttempts(list);
      setSelectedId((prev) => {
        if (prev && list.some((a) => a.attemptId === prev)) return prev;
        const firstGradable = list.find((a) => isAttemptGradable(a.status));
        return firstGradable?.attemptId ?? null;
      });
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load attempts for grading.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void loadAttempts();
  }, [loadAttempts]);

  const loadDetail = useCallback(async (attemptId: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const [resList, gradeList] = await Promise.all([
        listAttemptResponses(attemptId),
        listAttemptGrades(attemptId),
      ]);
      const rMap = new Map<string, AttemptResponseItem>();
      for (const r of resList) rMap.set(r.questionId, r);
      setResponses(rMap);

      const gMap = new Map<string, AttemptGrade>();
      const nextScores: Record<string, string> = {};
      const nextFeedback: Record<string, string> = {};
      for (const g of gradeList) {
        gMap.set(g.questionId, g);
        nextScores[g.questionId] = String(g.pointsAwarded);
        nextFeedback[g.questionId] = g.feedback;
      }
      setGrades(gMap);
      setScoreDrafts(nextScores);
      setFeedbackDrafts(nextFeedback);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load responses and grades.'));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    }
  }, [selectedId, loadDetail]);

  const selectedAttempt = attempts.find((a) => a.attemptId === selectedId) ?? null;

  const handleAutoGradeMcqs = async () => {
    if (!selectedAttempt || busyKey) return;
    setBusyKey('mcq');
    setError(null);
    setNotice(null);
    try {
      const result = await autoGradeAttemptMcqsCall(selectedAttempt.attemptId);
      setNotice(
        `Scored ${result.gradedMcqs} MCQ question${result.gradedMcqs === 1 ? '' : 's'} (total ${formatScore(
          result.totalScore,
          result.maxPoints
        )}).`
      );
      await Promise.all([loadAttempts(), loadDetail(selectedAttempt.attemptId)]);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not score MCQs.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveWrittenGrade = async (question: ExamQuestionWithKey) => {
    if (!selectedAttempt || busyKey) return;
    const check = validateWrittenScoreInput({
      rawScore: scoreDrafts[question.id] ?? '',
      maxPoints: question.points,
      feedback: feedbackDrafts[question.id] ?? '',
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setBusyKey(question.id);
    setError(null);
    setNotice(null);
    try {
      const result = await gradeWrittenResponseCall({
        attemptId: selectedAttempt.attemptId,
        questionId: question.id,
        pointsAwarded: check.pointsAwarded,
        feedback: check.feedback,
      });
      setNotice(
        `Saved grade for Q${question.order + 1} (total ${formatScore(
          result.totalScore,
          result.maxPoints
        )}).`
      );
      await Promise.all([loadAttempts(), loadDetail(selectedAttempt.attemptId)]);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not save written grade.'));
    } finally {
      setBusyKey(null);
    }
  };

  const handlePublish = async () => {
    if (!selectedAttempt || busyKey) return;
    setBusyKey('publish');
    setError(null);
    setNotice(null);
    try {
      const result = await publishAttemptResultsCall(selectedAttempt.attemptId);
      setNotice(
        `Results published for ${selectedAttempt.studentName || selectedAttempt.studentEmail}: ${formatScore(
          result.totalScore,
          result.maxPoints
        )}.`
      );
      await Promise.all([loadAttempts(), loadDetail(selectedAttempt.attemptId)]);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not publish results.'));
    } finally {
      setBusyKey(null);
    }
  };

  const gradableAttempts = attempts.filter((a) => isAttemptGradable(a.status));

  const handleExportCsv = () => {
    if (gradableAttempts.length === 0) return;
    const csv = buildGradesCsv(gradableAttempts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeExamId = examId.replace(/[^a-zA-Z0-9_-]/g, '');
    link.href = url;
    link.download = `veritas-grades-${safeExamId || 'exam'}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}
      {notice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {notice}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-600 py-8">Loading finalized attempts…</p>
      ) : gradableAttempts.length === 0 ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm font-medium text-slate-900">No finalized attempts yet</p>
          <p className="mt-1 text-sm text-slate-600">
            Submitted, expired, or terminated attempts will appear here for grading and publishing.
          </p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Finalized attempts ({gradableAttempts.length})
              </h2>
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Export CSV
              </button>
            </div>
            <ul className="divide-y divide-slate-200">
              {gradableAttempts.map((a) => {
                const isSelected = a.attemptId === selectedId;
                return (
                  <li key={a.attemptId}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(a.attemptId)}
                      className={`w-full text-left px-4 py-3 space-y-1 transition-colors ${
                        isSelected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">
                          {a.studentName || a.studentEmail}
                        </span>
                        <span
                          className={`text-xs font-medium tabular-nums ${
                            isSelected ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {formatScore(a.totalScore, a.maxPoints)}
                        </span>
                      </div>
                      <div
                        className={`text-xs flex items-center justify-between gap-2 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span>{formatAttemptStatus(a.status)}</span>
                        <span>{a.published ? 'Published' : 'Unpublished'}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            {!selectedAttempt ? (
              <p className="text-sm text-slate-600">Select an attempt to grade.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {selectedAttempt.studentName || 'Student'}
                    </h2>
                    <p className="text-xs text-slate-500">{selectedAttempt.studentEmail}</p>
                    <p className="mt-2 text-sm text-slate-700 tabular-nums">
                      Total: <span className="font-semibold">{formatScore(selectedAttempt.totalScore, selectedAttempt.maxPoints)}</span>
                      {' · '}MCQ: {selectedAttempt.mcqScore ?? '—'}
                      {' · '}Written: {selectedAttempt.writtenScore ?? '—'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void handleAutoGradeMcqs()}
                      className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {busyKey === 'mcq' ? 'Scoring…' : 'Score MCQs'}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void handlePublish()}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {busyKey === 'publish'
                        ? 'Publishing…'
                        : selectedAttempt.published
                        ? 'Re-publish results'
                        : 'Publish results'}
                    </button>
                  </div>
                </div>

                {detailLoading ? (
                  <p className="text-sm text-slate-600 py-4">Loading responses…</p>
                ) : (
                  <div className="space-y-4">
                    {questions.map((q, idx) => {
                      const resp = responses.get(q.id);
                      const grade = grades.get(q.id);
                      const isWritten = q.type !== 'mcq';
                      const selectedOpt = q.options.find((o) => o.id === resp?.selectedOptionId);
                      const correctOpt = q.options.find((o) => o.id === q.correctOptionId);

                      return (
                        <article
                          key={q.id}
                          className="rounded-lg border border-slate-200 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                                Q{idx + 1} · {q.type === 'mcq' ? 'Multiple choice' : 'Written'} ({q.points} pts)
                              </p>
                              <p className="mt-1 text-sm font-medium text-slate-900">{q.prompt}</p>
                            </div>
                            <span className="text-xs font-medium text-slate-700 tabular-nums shrink-0">
                              {grade ? `${grade.pointsAwarded} / ${q.points}` : 'Ungraded'}
                            </span>
                          </div>

                          {q.type === 'mcq' ? (
                            <div className="text-sm text-slate-700 space-y-1 bg-slate-50 rounded-md p-3">
                              <p>
                                <span className="font-medium">Student answer:</span>{' '}
                                {selectedOpt ? selectedOpt.text : 'No answer'}
                              </p>
                              <p>
                                <span className="font-medium">Correct option:</span>{' '}
                                {correctOpt ? correctOpt.text : 'Not set'}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <div className="text-sm text-slate-800 whitespace-pre-wrap bg-slate-50 rounded-md p-3 border border-slate-100">
                                {resp?.textAnswer?.trim() ? resp.textAnswer : 'No written response submitted.'}
                              </div>
                              {q.rubricNotes && (
                                <p className="text-xs text-slate-600">
                                  <span className="font-medium">Rubric:</span> {q.rubricNotes}
                                </p>
                              )}
                              {isWritten && (
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                                  <div>
                                    <label
                                      htmlFor={`score-${q.id}`}
                                      className="block text-xs font-medium text-slate-600 mb-1"
                                    >
                                      Score (0–{q.points})
                                    </label>
                                    <input
                                      id={`score-${q.id}`}
                                      type="number"
                                      step="0.25"
                                      min={0}
                                      max={q.points}
                                      value={scoreDrafts[q.id] ?? ''}
                                      onChange={(e) =>
                                        setScoreDrafts((prev) => ({
                                          ...prev,
                                          [q.id]: e.target.value,
                                        }))
                                      }
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                                    />
                                  </div>
                                  <div className="sm:col-span-2">
                                    <label
                                      htmlFor={`feedback-${q.id}`}
                                      className="block text-xs font-medium text-slate-600 mb-1"
                                    >
                                      Feedback (optional)
                                    </label>
                                    <input
                                      id={`feedback-${q.id}`}
                                      type="text"
                                      maxLength={1000}
                                      value={feedbackDrafts[q.id] ?? ''}
                                      onChange={(e) =>
                                        setFeedbackDrafts((prev) => ({
                                          ...prev,
                                          [q.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="Short feedback shown after publishing"
                                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() => void handleSaveWrittenGrade(q)}
                                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                                  >
                                    {busyKey === q.id ? 'Saving…' : 'Save grade'}
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
