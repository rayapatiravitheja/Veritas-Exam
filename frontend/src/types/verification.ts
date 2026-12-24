export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface VerificationRecord {
  verificationId: string;
  examId: string;
  examTitle: string;
  teacherUid: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  status: VerificationStatus;
  selfiePath: string;
  idCardPath: string;
  consentAccepted: boolean;
  submittedAt: Date | null;
  reviewedByUid: string | null;
  reviewedAt: Date | null;
  reviewNote: string;
  retentionDays: number | null;
  expiresAt: Date | null;
  photosPurged: boolean;
  photosPurgedAt: Date | null;
}
