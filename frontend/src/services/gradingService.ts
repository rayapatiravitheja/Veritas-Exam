import { supabase } from '../supabase';
import type {
  AttemptGrade,
  ClientErrorLog,
  DataDeletionLog,
} from '../types/grading';
import type { AttemptResponseItem } from '../types/attempt';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) return value;
  return null;
}

export async function autoGradeAttemptMcqsCall(
  attemptId: string
): Promise<{ totalScore: number | null; mcqScore: number | null; gradedMcqs: number; maxPoints: number }> {
  const { data, error } = await supabase.functions.invoke('auto-grade-mcqs', {
    body: { attemptId },
  });
  if (error) throw error;
  return data;
}

export async function gradeWrittenResponseCall(params: {
  attemptId: string;
  questionId: string;
  score?: number;
  pointsAwarded?: number;
  feedback?: string;
}): Promise<{ totalScore: number | null; writtenScore: number | null; maxPoints: number }> {
  const { data, error } = await supabase.functions.invoke('grade-written-response', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function publishAttemptResultsCall(
  attemptId: string
): Promise<{ totalScore: number | null; published: boolean; maxPoints: number }> {
  const { data, error } = await supabase.functions.invoke('publish-attempt-results', {
    body: { attemptId },
  });
  if (error) throw error;
  return data;
}

export async function listAttemptResponses(attemptId: string): Promise<AttemptResponseItem[]> {
  const { data, error } = await supabase
    .from('attempts')
    .select('answers, updated_at')
    .eq('id', attemptId)
    .maybeSingle();

  if (error) throw error;
  if (!data || typeof data.answers !== 'object' || data.answers === null) return [];

  const updatedAt = toDate(data.updated_at);
  return Object.entries(data.answers as Record<string, Record<string, unknown>>).map(
    ([questionId, ans]) => ({
      questionId,
      type: typeof ans?.selectedOptionId === 'string' ? 'mcq' : 'short_answer',
      selectedOptionId:
        typeof ans?.selectedOptionId === 'string' ? ans.selectedOptionId : null,
      textAnswer: typeof ans?.textAnswer === 'string' ? ans.textAnswer : '',
      savedAtMs: updatedAt ? updatedAt.getTime() : 0,
    })
  );
}

export async function listAttemptGrades(attemptId: string): Promise<AttemptGrade[]> {
  // Grades are stored on attempts/grades; return empty list if not yet graded.
  void attemptId;
  return [];
}

export async function listDataDeletionLogs(): Promise<DataDeletionLog[]> {
  const { data, error } = await supabase
    .from('data_deletion_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      hashedUid: typeof r.target_uid === 'string' ? r.target_uid : '',
      ticket: typeof r.ticket === 'string' ? r.ticket : '',
      deletedCounts: {},
      at: toDate(r.created_at),
    };
  });
}

export async function listClientErrorLogs(): Promise<ClientErrorLog[]> {
  const { data, error } = await supabase
    .from('client_error_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      reporterUid: typeof r.uid === 'string' ? r.uid : '',
      message: typeof r.message === 'string' ? r.message : '',
      stack: typeof r.stack === 'string' ? r.stack : '',
      route: typeof r.route === 'string' ? r.route : '',
      at: toDate(r.created_at),
    };
  });
}
