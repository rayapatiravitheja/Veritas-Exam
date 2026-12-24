import { supabase } from '../supabase';
import type {
  ProctoringViolation,
  ViolationReviewStatus,
  ViolationSeverity,
  ViolationType,
} from '../types/proctoring';
import { buildSnapshotStoragePath } from '../utils/proctoringUtils';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) return value;
  return null;
}

function isViolationType(value: unknown): value is ViolationType {
  return (
    value === 'tab_switch' ||
    value === 'window_blur' ||
    value === 'fullscreen_exit' ||
    value === 'copy_paste' ||
    value === 'camera_lost' ||
    value === 'mic_lost' ||
    value === 'audio_spike' ||
    value === 'other'
  );
}

function isSeverity(value: unknown): value is ViolationSeverity {
  return value === 'low' || value === 'medium' || value === 'high';
}

function isReviewStatus(value: unknown): value is ViolationReviewStatus {
  return value === 'pending' || value === 'dismissed' || value === 'confirmed';
}

function mapViolationRow(row: Record<string, unknown>): ProctoringViolation {
  return {
    violationId: String(row.id ?? ''),
    examId: typeof row.exam_id === 'string' ? row.exam_id : '',
    attemptId: typeof row.attempt_id === 'string' ? row.attempt_id : '',
    studentUid: typeof row.student_uid === 'string' ? row.student_uid : '',
    studentName: '',
    studentEmail: '',
    teacherUid: typeof row.teacher_uid === 'string' ? row.teacher_uid : '',
    type: isViolationType(row.type) ? row.type : ('visibility_hidden' as ViolationType),
    severity: isSeverity(row.severity) ? row.severity : 'medium',
    message: typeof row.message === 'string' ? row.message : '',
    snapshotPath:
      typeof row.snapshot_path === 'string' ? row.snapshot_path : null,
    createdAt: toDate(row.created_at),
    review: isReviewStatus(row.review_status)
      ? row.review_status
      : row.reviewed === true
        ? 'confirmed'
        : 'pending',
    reviewNote: typeof row.review_note === 'string' ? row.review_note : '',
    reviewedAt: toDate(row.reviewed_at),
    reviewedByUid: typeof row.reviewed_by === 'string' ? row.reviewed_by : null,
    expiresAt: toDate(row.expires_at),
    snapshotPurged: Boolean(row.purged_at),
  };
}

export async function recordProctoringConsentCall(params: {
  attemptId: string;
  consentAccepted?: boolean;
  cameraEnabled?: boolean;
  micEnabled?: boolean;
  fullscreenEnabled?: boolean;
}): Promise<{ attemptId: string; consented: boolean }> {
  const { data, error } = await supabase.functions.invoke('record-proctoring-consent', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function recordProctoringEventCall(params: {
  attemptId: string;
  type: ViolationType;
  severity?: ViolationSeverity;
  message: string;
  snapshotStoragePath?: string | null;
}): Promise<{ violationId: string; violationCount: number }> {
  const { data, error } = await supabase.functions.invoke('record-proctoring-event', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function uploadSnapshotAndRecordEvent(params: {
  examId: string;
  attemptId: string;
  type: ViolationType;
  severity?: ViolationSeverity;
  message: string;
  snapshotBlob?: Blob | null;
}): Promise<{ violationId: string; violationCount: number }> {
  let snapshotStoragePath: string | null = null;

  if (params.snapshotBlob && params.snapshotBlob.size > 0) {
    const fileId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const storagePath = buildSnapshotStoragePath({
      examId: params.examId,
      attemptId: params.attemptId,
      fileId,
      ext: 'jpg',
    }).replace(/^snapshots\//, '');

    const { error: uploadError } = await supabase.storage
      .from('snapshots')
      .upload(storagePath, params.snapshotBlob, {
        contentType: 'image/jpeg',
        upsert: true,
      });

    if (!uploadError) {
      snapshotStoragePath = storagePath;
    }
  }

  return recordProctoringEventCall({
    attemptId: params.attemptId,
    type: params.type,
    severity: params.severity,
    message: params.message,
    snapshotStoragePath,
  });
}

export async function reviewProctoringViolationCall(params: {
  attemptId: string;
  violationId: string;
  decision?: 'dismissed' | 'confirmed';
  review?: 'dismissed' | 'confirmed';
  note?: string;
  reviewNote?: string;
}): Promise<{ violationId: string; reviewStatus: ViolationReviewStatus }> {
  const { data, error } = await supabase.functions.invoke('review-proctoring-violation', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function warnStudentAttemptCall(params: {
  attemptId: string;
  message: string;
}): Promise<{ attemptId: string; warned: boolean }> {
  const { data, error } = await supabase.functions.invoke('warn-student-attempt', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function terminateStudentAttemptCall(params: {
  attemptId: string;
  reason: string;
}): Promise<{ attemptId: string; status: 'terminated' }> {
  const { data, error } = await supabase.functions.invoke('terminate-student-attempt', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function getSnapshotDownloadUrl(storagePath: string): Promise<string> {
  const cleanPath = storagePath.replace(/^snapshots\//, '');
  const { data, error } = await supabase.storage
    .from('snapshots')
    .createSignedUrl(cleanPath, 300);
  if (error || !data?.signedUrl) throw error ?? new Error('Unable to create signed URL.');
  return data.signedUrl;
}

export async function listExamViolationsForTeacher(
  examId: string,
  teacherUid: string
): Promise<ProctoringViolation[]> {
  const { data, error } = await supabase
    .from('proctoring_events')
    .select('*')
    .eq('exam_id', examId)
    .eq('teacher_uid', teacherUid)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []).map((row) => mapViolationRow(row as Record<string, unknown>));
}
