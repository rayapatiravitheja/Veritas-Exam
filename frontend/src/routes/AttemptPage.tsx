import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { ProctoringConsentCard } from '../features/proctoring/ProctoringConsentCard';
import { useProctoringMonitor } from '../features/proctoring/useProctoringMonitor';
import { AttemptTimer } from '../features/student/AttemptTimer';
import {
  ExamQuestionCard,
  type SaveIndicatorState,
} from '../features/student/ExamQuestionCard';
import { useAuth } from '../features/auth/AuthContext';
import {
  callGetServerTime,
  callSaveAttemptAnswer,
  callStartOrResumeAttempt,
  callSubmitAttempt,
  subscribeToAttemptStatus,
} from '../services/attemptService';
import { getStudentAccommodationForExam } from '../services/examService';
import { recordProctoringConsentCall } from '../services/proctoringService';
import type { AttemptStatus, StartAttemptPayload } from '../types/attempt';
import type { StudentAccommodation } from '../types/exam';
import {
  computeClockOffsetMs,
  computeMidpointClockOffsetMs,
  formatAttemptStatus,
  isResponseAnswered,
} from '../utils/attemptTimer';
import { normalizeAuthError } from '../utils/authValidation';

interface DraftAnswer {
  selectedOptionId: string | null;
  textAnswer: string;
}

export function AttemptPage() {
  const { examId } = useParams<{ examId: string }>();
  const { user } = useAuth();

  const [session, setSession] = useState<StartAttemptPayload | null>(null);
  const [accommodation, setAccommodation] = useState<StudentAccommodation | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [status, setStatus] = useState<AttemptStatus>('in_progress');
  const [answers, setAnswers] = useState<Record<string, DraftAnswer>>({});
  const [saveStates, setSaveStates] = useState<Record<string, SaveIndicatorState>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedAtMs, setSubmittedAtMs] = useState<number | null>(null);
  const [consentDone, setConsentDone] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [mediaPrefs, setMediaPrefs] = useState({ enableCamera: false, enableMic: false });
  const [teacherWarning, setTeacherWarning] = useState<string | null>(null);
  const [terminatedReason, setTerminatedReason] = useState<string>('');

  const monitor = useProctoringMonitor({
    active: Boolean(session) && status === 'in_progress' && consentDone,
    examId: session?.examId,
    attemptId: session?.attemptId,
    enableCamera: mediaPrefs.enableCamera && !accommodation?.waiveCamera,
    enableMic: mediaPrefs.enableMic && !accommodation?.waiveMicrophone,
    waiveFullscreen: accommodation?.waiveFullscreen === true,
  });

  const timersRef = useRef<Map<string, number>>(new Map());
  const latestAnswersRef = useRef<Record<string, DraftAnswer>>({});
  latestAnswersRef.current = answers;

  const initAttempt = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    setError(null);
    try {
      const [payload, acc] = await Promise.all([
        callStartOrResumeAttempt(examId),
        user ? getStudentAccommodationForExam(examId, user.uid).catch(() => null) : Promise.resolve(null),
      ]);
      setSession(payload);
      setAccommodation(acc);
      setClockOffsetMs(computeClockOffsetMs(payload.serverNowMs, Date.now()));
      setStatus(payload.attempt.status);
      setSubmittedAtMs(payload.attempt.submittedAtMs);

      const initial: Record<string, DraftAnswer> = {};
      for (const q of payload.questions) {
        initial[q.id] = { selectedOptionId: null, textAnswer: '' };
      }
      for (const r of payload.responses) {
        initial[r.questionId] = {
          selectedOptionId: r.selectedOptionId,
          textAnswer: r.textAnswer,
        };
      }
      setAnswers(initial);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not open this exam attempt.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void initAttempt();
    const timers = timersRef.current;
    return () => {
      for (const id of timers.values()) {
        window.clearTimeout(id);
      }
      timers.clear();
    };
  }, [initAttempt]);

  useEffect(() => {
    if (!session?.attemptId) return;
    return subscribeToAttemptStatus(session.attemptId, (update) => {
      if (update.lastWarningMessage) {
        setTeacherWarning(update.lastWarningMessage);
      }
      if (update.status === 'terminated') {
        setTerminatedReason(update.terminatedReason);
        setStatus('terminated');
      } else if (update.status === 'expired' || update.status === 'submitted') {
        setStatus(update.status);
      }
    });
  }, [session?.attemptId]);

  useEffect(() => {
    if (!session?.attemptId || status !== 'in_progress') return;
    let cancelled = false;
    let syncing = false;

    const syncClock = async () => {
      if (syncing || cancelled) return;
      syncing = true;
      const startedMs = Date.now();
      try {
        const res = await callGetServerTime();
        const finishedMs = Date.now();
        if (!cancelled && Number.isFinite(res.serverNowMs)) {
          setClockOffsetMs(computeMidpointClockOffsetMs(res.serverNowMs, startedMs, finishedMs));
        }
      } catch {
        // Keep the existing offset if a background clock sync fails transiently.
      } finally {
        syncing = false;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncClock();
      }
    };

    const intervalId = window.setInterval(() => {
      void syncClock();
    }, 120_000);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [session?.attemptId, status]);

  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleAcceptConsent = async (prefs: { enableCamera: boolean; enableMic: boolean }) => {
    if (!session || consentBusy) return;
    const effectivePrefs = {
      enableCamera: accommodation?.waiveCamera ? false : prefs.enableCamera,
      enableMic: accommodation?.waiveMicrophone ? false : prefs.enableMic,
    };
    setConsentBusy(true);
    setConsentError(null);
    try {
      await recordProctoringConsentCall({
        attemptId: session.attemptId,
        consentAccepted: true,
        cameraEnabled: effectivePrefs.enableCamera,
        micEnabled: effectivePrefs.enableMic,
      });
      setMediaPrefs(effectivePrefs);
      setConsentDone(true);
      if (!accommodation?.waiveFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.().catch(() => {});
      }
    } catch (err) {
      setConsentError(normalizeAuthError(err, 'Could not record proctoring consent.'));
    } finally {
      setConsentBusy(false);
    }
  };

  const persistAnswer = useCallback(
    async (questionId: string, draft: DraftAnswer) => {
      if (!session || status !== 'in_progress') return;
      setSaveStates((prev) => ({ ...prev, [questionId]: 'saving' }));
      try {
        await callSaveAttemptAnswer({
          attemptId: session.attemptId,
          questionId,
          selectedOptionId: draft.selectedOptionId,
          textAnswer: draft.textAnswer,
        });
        setSaveStates((prev) => ({ ...prev, [questionId]: 'saved' }));
      } catch (err) {
        const msg = normalizeAuthError(err, 'Could not save answer.');
        setSaveStates((prev) => ({ ...prev, [questionId]: 'error' }));
        if (msg.toLowerCase().includes('expired')) {
          setStatus('expired');
        } else {
          setError(msg);
        }
      }
    },
    [session, status]
  );

  const flushQuestionSave = useCallback(
    (questionId: string) => {
      const pending = timersRef.current.get(questionId);
      if (pending !== undefined) {
        window.clearTimeout(pending);
        timersRef.current.delete(questionId);
        const draft = latestAnswersRef.current[questionId];
        if (draft) {
          void persistAnswer(questionId, draft);
        }
      }
    },
    [persistAnswer]
  );

  const flushAllPending = useCallback(async () => {
    if (!session || status !== 'in_progress') return;
    const pendingIds = Array.from(timersRef.current.keys());
    for (const qId of pendingIds) {
      const timerId = timersRef.current.get(qId);
      if (timerId !== undefined) window.clearTimeout(timerId);
      timersRef.current.delete(qId);
    }
    await Promise.all(
      pendingIds.map((qId) => {
        const draft = latestAnswersRef.current[qId];
        return draft ? persistAnswer(qId, draft) : Promise.resolve();
      })
    );
  }, [session, status, persistAnswer]);

  const handleSelectOption = (questionId: string, optionId: string) => {
    const draft: DraftAnswer = { selectedOptionId: optionId, textAnswer: '' };
    setAnswers((prev) => ({ ...prev, [questionId]: draft }));
    void persistAnswer(questionId, draft);
  };

  const handleTextChange = (questionId: string, value: string) => {
    const draft: DraftAnswer = { selectedOptionId: null, textAnswer: value };
    setAnswers((prev) => ({ ...prev, [questionId]: draft }));
    setSaveStates((prev) => ({ ...prev, [questionId]: 'idle' }));

    const prevTimer = timersRef.current.get(questionId);
    if (prevTimer !== undefined) window.clearTimeout(prevTimer);

    const nextTimer = window.setTimeout(() => {
      timersRef.current.delete(questionId);
      void persistAnswer(questionId, draft);
    }, 1200);
    timersRef.current.set(questionId, nextTimer);
  };

  const handleFinalize = useCallback(async () => {
    if (!session || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await flushAllPending();
      const result = await callSubmitAttempt(session.attemptId);
      setStatus(result.status);
      setSubmittedAtMs(result.submittedAtMs);
      setConfirmSubmit(false);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not submit your exam.'));
    } finally {
      setSubmitting(false);
    }
  }, [session, submitting, flushAllPending]);

  const currentQuestion = session?.questions[activeIndex];
  const answeredCount = session
    ? session.questions.filter((q) => {
        const ans = answers[q.id];
        return ans
          ? isResponseAnswered({
              type: q.type,
              selectedOptionId: ans.selectedOptionId,
              textAnswer: ans.textAnswer,
            })
          : false;
      }).length
    : 0;

  return (
    <AppShell
      title={session?.attempt.examTitle ?? 'Exam'}
      subtitle={
        session
          ? `${formatAttemptStatus(status)} · ${answeredCount} of ${
              session.questions.length || session.attempt.questionOrder.length
            } answered`
          : 'Server-timed examination session.'
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-600 py-8">Loading exam session…</p>
      ) : !session ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-lg space-y-4">
          <p className="text-sm text-slate-600">
            This exam cannot be opened right now. Return to your dashboard to check your assigned exams.
          </p>
          <Link
            to="/student"
            className="inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Back to my exams
          </Link>
        </div>
      ) : status !== 'in_progress' ? (
        <section className="bg-white border border-slate-200 rounded-xl p-8 max-w-xl space-y-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {status === 'submitted'
              ? 'Attempt submitted'
              : status === 'terminated'
              ? 'Attempt terminated'
              : 'Time expired'}
          </p>
          <h2 className="text-xl font-semibold text-slate-900">
            {status === 'submitted'
              ? 'Your answers have been recorded.'
              : status === 'terminated'
              ? 'Your teacher ended this attempt.'
              : 'Your exam window has ended.'}
          </h2>
          <p className="text-sm text-slate-600">
            {status === 'terminated' && terminatedReason
              ? `Reason: ${terminatedReason} `
              : null}
            {submittedAtMs
              ? `Finalized on ${new Date(submittedAtMs).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}.`
              : 'Your saved answers have been locked.'}{' '}
            Results will appear on your dashboard after grading and publication.
          </p>
          <Link
            to="/student"
            className="inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Return to my exams
          </Link>
        </section>
      ) : !consentDone ? (
        <ProctoringConsentCard
          key={accommodation?.accommodationId ?? 'default'}
          examTitle={session.attempt.examTitle}
          busy={consentBusy}
          error={consentError}
          accommodation={accommodation}
          onAccept={handleAcceptConsent}
        />
      ) : (
        <div className="space-y-6">
          {teacherWarning && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-sm text-amber-950"
            >
              <span className="font-semibold">Teacher notice:</span> {teacherWarning}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3">
            <AttemptTimer
              expiresAtMs={session.attempt.expiresAtMs}
              clockOffsetMs={clockOffsetMs}
              onExpired={() => void handleFinalize()}
            />
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 tabular-nums">
                {answeredCount} / {session.questions.length} answered
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmSubmit(true)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Submit exam
              </button>
            </div>
          </div>

          {confirmSubmit && (
            <div
              role="region"
              aria-label="Confirm submission"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-amber-950">
                Submit your exam now? You answered{' '}
                <span className="font-semibold">
                  {answeredCount} of {session.questions.length}
                </span>{' '}
                questions. You cannot edit answers after submitting.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmSubmit(false)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Keep working
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinalize()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {submitting ? 'Submitting…' : 'Confirm submit'}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            <div className="lg:col-span-3 space-y-4">
              {currentQuestion && (
                <ExamQuestionCard
                  index={activeIndex}
                  total={session.questions.length}
                  question={currentQuestion}
                  selectedOptionId={answers[currentQuestion.id]?.selectedOptionId ?? null}
                  textAnswer={answers[currentQuestion.id]?.textAnswer ?? ''}
                  saveState={saveStates[currentQuestion.id] ?? 'idle'}
                  disabled={submitting}
                  onSelectOption={(optId) => handleSelectOption(currentQuestion.id, optId)}
                  onTextChange={(val) => handleTextChange(currentQuestion.id, val)}
                  onFlushSave={() => flushQuestionSave(currentQuestion.id)}
                />
              )}

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => {
                    if (currentQuestion) flushQuestionSave(currentQuestion.id);
                    setActiveIndex((i) => Math.max(0, i - 1));
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= session.questions.length - 1}
                  onClick={() => {
                    if (currentQuestion) flushQuestionSave(currentQuestion.id);
                    setActiveIndex((i) => Math.min(session.questions.length - 1, i + 1));
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>

            <nav
              aria-label="Question navigator"
              className="bg-white border border-slate-200 rounded-xl p-4"
            >
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-3">
                Questions
              </p>
              <div className="grid grid-cols-5 gap-2">
                {session.questions.map((q, idx) => {
                  const ans = answers[q.id];
                  const answered = ans
                    ? isResponseAnswered({
                        type: q.type,
                        selectedOptionId: ans.selectedOptionId,
                        textAnswer: ans.textAnswer,
                      })
                    : false;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      aria-current={isActive ? 'step' : undefined}
                      aria-label={`Question ${idx + 1}${answered ? ', answered' : ', unanswered'}`}
                      onClick={() => {
                        if (currentQuestion) flushQuestionSave(currentQuestion.id);
                        setActiveIndex(idx);
                      }}
                      className={`h-9 rounded-md border text-xs font-medium tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900'
                          : answered
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </nav>
            {mediaPrefs.enableCamera && (
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2 lg:col-start-4">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Camera preview
                </p>
                <video
                  ref={monitor.videoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full rounded-lg bg-slate-900 aspect-video object-cover"
                />
                {monitor.cameraState === 'denied' && (
                  <p className="text-xs text-amber-800">Camera unavailable — flagged for review.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {status === 'in_progress' && consentDone && !accommodation?.waiveFullscreen && !isFullscreen && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-6 text-center space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Fullscreen Required</h2>
            <p className="text-sm text-slate-600">
              This exam requires strict fullscreen mode. Please enter fullscreen to view and answer questions.
            </p>
            <button
              type="button"
              onClick={() => void document.documentElement.requestFullscreen?.().catch(() => {})}
              className="w-full px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Enter Fullscreen
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
