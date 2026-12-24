import { supabase } from '../supabase';
import type {
  VerificationRecord,
  VerificationStatus,
} from '../types/verification';
import { buildIdPhotoStoragePath } from '../utils/verificationValidation';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) return value;
  return null;
}

function isVerificationStatus(value: unknown): value is VerificationStatus {
  return value === 'pending' || value === 'approved' || value === 'rejected';
}

function mapVerificationRow(row: Record<string, unknown>): VerificationRecord {
  return {
    verificationId: String(row.id ?? ''),
    examId: typeof row.exam_id === 'string' ? row.exam_id : '',
    examTitle: '',
    studentUid: typeof row.student_uid === 'string' ? row.student_uid : '',
    studentEmail: typeof row.student_email === 'string' ? row.student_email : '',
    studentName: typeof row.student_name === 'string' ? row.student_name : '',
    teacherUid: typeof row.teacher_uid === 'string' ? row.teacher_uid : '',
    status: isVerificationStatus(row.status) ? row.status : 'pending',
    selfiePath: typeof row.selfie_path === 'string' ? row.selfie_path : '',
    idCardPath: typeof row.id_path === 'string' ? row.id_path : '',
    consentAccepted: Boolean(row.created_at),
    submittedAt: toDate(row.created_at),
    reviewedAt: toDate(row.reviewed_at),
    reviewedByUid: typeof row.reviewed_by === 'string' ? row.reviewed_by : null,
    reviewNote: typeof row.review_note === 'string' ? row.review_note : '',
    expiresAt: toDate(row.expires_at),
    retentionDays: 30,
    photosPurged: Boolean(row.purged_at),
    photosPurgedAt: toDate(row.purged_at),
  };
}

export async function uploadAndSubmitIdentityVerification(params: {
  examId: string;
  studentUid: string;
  selfieFile: File;
  idFile?: File;
  idCardFile?: File;
  selfieExt?: 'jpg' | 'png';
  idExt?: 'jpg' | 'png';
  idCardExt?: 'jpg' | 'png';
  consentAccepted: boolean;
}): Promise<{ verificationId: string; status: VerificationStatus }> {
  const { examId, studentUid, selfieFile, consentAccepted } = params;
  const idFile = params.idFile ?? params.idCardFile;
  if (!idFile) throw new Error('ID card file is required.');

  const selfieExt = params.selfieExt ?? (selfieFile.type === 'image/png' ? 'png' : 'jpg');
  const idExt = params.idExt ?? params.idCardExt ?? (idFile.type === 'image/png' ? 'png' : 'jpg');

  const selfiePath = buildIdPhotoStoragePath({
    examId,
    studentUid,
    kind: 'selfie',
    ext: selfieExt,
  }).replace(/^idPhotos\//, '');
  const idPath = buildIdPhotoStoragePath({
    examId,
    studentUid,
    kind: 'id',
    ext: idExt,
  }).replace(/^idPhotos\//, '');

  const [selfieUpload, idUpload] = await Promise.all([
    supabase.storage.from('id-photos').upload(selfiePath, selfieFile, {
      contentType: selfieFile.type,
      upsert: true,
    }),
    supabase.storage.from('id-photos').upload(idPath, idFile, {
      contentType: idFile.type,
      upsert: true,
    }),
  ]);

  if (selfieUpload.error) throw selfieUpload.error;
  if (idUpload.error) throw idUpload.error;

  const { data, error } = await supabase.functions.invoke('submit-identity-verification', {
    body: {
      examId,
      selfieStoragePath: selfiePath,
      idStoragePath: idPath,
      consentAccepted,
    },
  });
  if (error) throw error;
  return data;
}

export async function reviewIdentityVerificationCall(params: {
  verificationId: string;
  decision: 'approved' | 'rejected';
  note?: string;
  reviewNote?: string;
}): Promise<{ verificationId: string; status: VerificationStatus }> {
  const { data, error } = await supabase.functions.invoke('review-identity-verification', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function getIdPhotoDownloadUrl(storagePath: string): Promise<string> {
  const cleanPath = storagePath.replace(/^idPhotos\//, '');
  const { data, error } = await supabase.storage
    .from('id-photos')
    .createSignedUrl(cleanPath, 300);
  if (error || !data?.signedUrl) throw error ?? new Error('Unable to create signed URL.');
  return data.signedUrl;
}

export async function getStudentVerificationForExam(
  examId: string,
  studentUid: string
): Promise<VerificationRecord | null> {
  const { data, error } = await supabase
    .from('identity_verifications')
    .select('*')
    .eq('exam_id', examId)
    .eq('student_uid', studentUid)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapVerificationRow(data as Record<string, unknown>);
}

export async function listStudentVerifications(
  studentUid: string
): Promise<VerificationRecord[]> {
  const { data, error } = await supabase
    .from('identity_verifications')
    .select('*')
    .eq('student_uid', studentUid)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return (data ?? []).map((row) => mapVerificationRow(row as Record<string, unknown>));
}

export async function listExamVerificationsForTeacher(
  examId: string,
  teacherUid: string
): Promise<VerificationRecord[]> {
  const { data, error } = await supabase
    .from('identity_verifications')
    .select('*')
    .eq('exam_id', examId)
    .eq('teacher_uid', teacherUid)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []).map((row) => mapVerificationRow(row as Record<string, unknown>));
}
