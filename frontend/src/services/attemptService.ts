import { supabase } from '../supabase';
import type {
  AttemptStatus,
  AttemptSummary,
  SaveAnswerResult,
  StartAttemptPayload,
  SubmitAttemptResult,
} from '../types/attempt';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) return value;
  return null;
}

function isAttemptStatus(value: unknown): value is AttemptStatus {
  return (
    value === 'in_progress' ||
    value === 'submitted' ||
    value === 'expired' ||
    value === 'terminated'
  );
}

function mapAttemptRow(row: Record<string, unknown>): AttemptSummary {
  return {
    attemptId: String(row.id ?? ''),
    examId: typeof row.exam_id === 'string' ? row.exam_id : '',
    examTitle: '',
    studentUid: typeof row.student_uid === 'string' ? row.student_uid : '',
    studentName: '',
    studentEmail: '',
    teacherUid: typeof row.teacher_uid === 'string' ? row.teacher_uid : '',
    durationMinutes: 60,
    questionCount: 0,
    savedCount: 0,
    warningCount: 0,
    maxPoints: 0,
    publishedAt: null,
    status: isAttemptStatus(row.status) ? row.status : 'in_progress',
    startedAt: toDate(row.started_at),
    expiresAt: toDate(row.expires_at),
    submittedAt: toDate(row.submitted_at),
    mcqScore: typeof row.mcq_score === 'number' ? row.mcq_score : null,
    writtenScore: typeof row.written_score === 'number' ? row.written_score : null,
    totalScore: typeof row.total_score === 'number' ? row.total_score : null,
    published: row.published === true,
    violationCount: typeof row.violation_count === 'number' ? row.violation_count : 0,
    lastWarningMessage:
      typeof row.warning_message === 'string' ? row.warning_message : '',
    terminatedReason:
      typeof row.termination_reason === 'string' ? row.termination_reason : '',
  };
}

export async function callStartOrResumeAttempt(examId: string): Promise<StartAttemptPayload> {
  const { data, error } = await supabase.functions.invoke('start-or-resume-attempt', {
    body: { examId },
  });
  if (error) throw error;
  return data;
}

export async function callSaveAttemptAnswer(payload: {
  attemptId: string;
  questionId: string;
  selectedOptionId?: string | null;
  textAnswer?: string | null;
}): Promise<SaveAnswerResult> {
  const { data, error } = await supabase.functions.invoke('save-attempt-answer', {
    body: payload,
  });
  if (error) throw error;
  return data;
}

export async function callSubmitAttempt(attemptId: string): Promise<SubmitAttemptResult> {
  const { data, error } = await supabase.functions.invoke('submit-attempt', {
    body: { attemptId },
  });
  if (error) throw error;
  return data;
}

export async function callGetServerTime(): Promise<{ serverNowMs: number }> {
  const { data, error } = await supabase.functions.invoke('get-server-time', {
    body: {},
  });
  if (error) throw error;
  return { serverNowMs: data?.serverTimeMs ?? data?.serverNowMs ?? Date.now() };
}

export async function listStudentAttempts(studentUid: string): Promise<AttemptSummary[]> {
  const { data, error } = await supabase
    .from('attempts')
    .select('*')
    .eq('student_uid', studentUid)
    .order('started_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => mapAttemptRow(row as Record<string, unknown>));
}

export function subscribeToAttemptStatus(
  attemptId: string,
  onUpdate: (update: {
    status: AttemptStatus;
    lastWarningMessage: string;
    terminatedReason: string;
  }) => void
): () => void {
  const channel = supabase
    .channel(`attempt-status-${attemptId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'attempts',
        filter: `id=eq.${attemptId}`,
      },
      (payload) => {
        const row = (payload.new ?? {}) as Record<string, unknown>;
        onUpdate({
          status: isAttemptStatus(row.status) ? row.status : 'in_progress',
          lastWarningMessage:
            typeof row.warning_message === 'string' ? row.warning_message : '',
          terminatedReason:
            typeof row.termination_reason === 'string' ? row.termination_reason : '',
        });
      }
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

export async function listExamAttemptsForTeacher(
  examId: string,
  teacherUid: string
): Promise<AttemptSummary[]> {
  const { data, error } = await supabase
    .from('attempts')
    .select('*')
    .eq('exam_id', examId)
    .eq('teacher_uid', teacherUid)
    .order('started_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []).map((row) => mapAttemptRow(row as Record<string, unknown>));
}
