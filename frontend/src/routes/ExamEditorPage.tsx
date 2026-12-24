import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { AssignmentsPanel } from '../features/teacher/AssignmentsPanel';
import { ExamAttemptsPanel } from '../features/teacher/ExamAttemptsPanel';
import { ExamSettingsPanel } from '../features/teacher/ExamSettingsPanel';
import { GradingPanel } from '../features/teacher/GradingPanel';
import { ProctoringAlertsPanel } from '../features/teacher/ProctoringAlertsPanel';
import { QuestionEditor } from '../features/teacher/QuestionEditor';
import { VerificationReviewPanel } from '../features/teacher/VerificationReviewPanel';
import { useAuth } from '../features/auth/AuthContext';
import {
  getExamById,
  listExamAccommodationsForTeacher,
  listExamAssignments,
  listExamQuestionsWithKeys,
  listQuestionCorrectionLogs,
} from '../services/examService';
import type {
  ExamAssignment,
  ExamQuestionWithKey,
  ExamSummary,
  QuestionCorrectionLog,
  StudentAccommodation,
} from '../types/exam';
import { normalizeAuthError } from '../utils/authValidation';
import { canEditExamContent, formatDuration, formatExamStatus } from '../utils/examValidation';

type EditorTab = 'questions' | 'assignments' | 'identity' | 'attempts' | 'alerts' | 'grading' | 'settings';

export function ExamEditorPage() {
  const { examId } = useParams<{ examId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [exam, setExam] = useState<ExamSummary | null>(null);
  const [questions, setQuestions] = useState<ExamQuestionWithKey[]>([]);
  const [assignments, setAssignments] = useState<ExamAssignment[]>([]);
  const [accommodations, setAccommodations] = useState<StudentAccommodation[]>([]);
  const [correctionLogs, setCorrectionLogs] = useState<QuestionCorrectionLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<EditorTab>('questions');

  const loadAll = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    setError(null);
    try {
      const [examDoc, qList, aList, logList, accList] = await Promise.all([
        getExamById(examId),
        listExamQuestionsWithKeys(examId),
        listExamAssignments(examId),
        listQuestionCorrectionLogs(examId).catch(() => []),
        user ? listExamAccommodationsForTeacher(examId, user.uid).catch(() => []) : Promise.resolve([]),
      ]);
      if (!examDoc) {
        setError('Exam not found or you do not have access.');
        setExam(null);
        return;
      }
      setExam(examDoc);
      setQuestions(qList);
      setAssignments(aList);
      setCorrectionLogs(logList);
      setAccommodations(accList);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load this exam.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  return (
    <AppShell
      title={exam?.title ?? 'Exam editor'}
      subtitle={
        exam
          ? `${formatExamStatus(exam.status)} · ${formatDuration(exam.durationMinutes)} · ${
              exam.questionCount
            } question${exam.questionCount === 1 ? '' : 's'} (${exam.totalPoints} pts)`
          : 'Manage questions, assignments, and settings.'
      }
    >
      <div className="mb-5">
        <Link
          to="/teacher"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
        >
          Back to exams
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading && !exam ? (
        <p className="text-sm text-slate-600 py-8">Loading exam…</p>
      ) : exam ? (
        <div className="space-y-6">
          <div
            role="tablist"
            aria-label="Exam sections"
            className="inline-flex flex-wrap rounded-lg bg-slate-200/70 p-1 gap-1"
          >
            {(
              [
                { id: 'questions', label: `Questions (${questions.length})` },
                { id: 'assignments', label: `Assignments (${assignments.length})` },
                { id: 'identity', label: 'Identity' },
                { id: 'attempts', label: 'Attempts' },
                { id: 'alerts', label: 'Alerts' },
                { id: 'grading', label: 'Grading' },
                { id: 'settings', label: 'Settings' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`exam-tab-${item.id}`}
                aria-selected={tab === item.id}
                aria-controls="exam-tabpanel"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  tab === item.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            id="exam-tabpanel"
            role="tabpanel"
            aria-labelledby={`exam-tab-${tab}`}
          >
            {tab === 'questions' && (
              <QuestionEditor
                examId={exam.id}
                editable={canEditExamContent(exam.status)}
                questions={questions}
                correctionLogs={correctionLogs}
                onChanged={loadAll}
              />
            )}
            {tab === 'assignments' && (
              <AssignmentsPanel
                examId={exam.id}
                examStatus={exam.status}
                assignments={assignments}
                accommodations={accommodations}
                onChanged={loadAll}
              />
            )}
            {tab === 'identity' && <VerificationReviewPanel examId={exam.id} />}
            {tab === 'attempts' && <ExamAttemptsPanel examId={exam.id} />}
            {tab === 'alerts' && <ProctoringAlertsPanel examId={exam.id} />}
            {tab === 'grading' && <GradingPanel examId={exam.id} questions={questions} />}
            {tab === 'settings' && (
              <ExamSettingsPanel
                key={`${exam.id}-${exam.status}-${exam.updatedAt?.getTime() ?? 0}`}
                exam={exam}
                questions={questions}
                onUpdated={loadAll}
                onDeleted={() => void navigate('/teacher', { replace: true })}
              />
            )}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
