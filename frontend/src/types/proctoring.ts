export type ViolationType =
  | 'tab_hidden'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'copy_attempt'
  | 'paste_attempt'
  | 'camera_lost'
  | 'mic_lost'
  | 'audio_spike'
  | 'multi_face'
  | 'no_face'
  | 'object_detected'
  | 'manual_flag';

export type ViolationSeverity = 'low' | 'medium' | 'high';

export type ViolationReviewStatus = 'pending' | 'dismissed' | 'confirmed';

export interface ProctoringViolation {
  violationId: string;
  attemptId: string;
  examId: string;
  teacherUid: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  type: ViolationType;
  severity: ViolationSeverity;
  message: string;
  snapshotPath: string | null;
  snapshotPurged: boolean;
  review: ViolationReviewStatus;
  reviewedByUid: string | null;
  reviewedAt: Date | null;
  reviewNote: string;
  createdAt: Date | null;
  expiresAt: Date | null;
}
