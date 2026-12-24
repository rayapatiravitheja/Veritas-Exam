import type { VerificationStatus } from '../types/verification';

export const MAX_ID_PHOTO_BYTES = 5 * 1024 * 1024;
export const ALLOWED_ID_PHOTO_TYPES = ['image/jpeg', 'image/png'] as const;

export function validateIdPhotoFile(
  file: { type: string; size: number } | null
): { ok: true; ext: 'jpg' | 'png' } | { ok: false; message: string } {
  if (!file) {
    return { ok: false, message: 'Select a JPEG or PNG photo.' };
  }
  if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
    return { ok: false, message: 'Only JPEG and PNG image files are allowed.' };
  }
  if (file.size <= 0) {
    return { ok: false, message: 'Selected image file is empty.' };
  }
  if (file.size > MAX_ID_PHOTO_BYTES) {
    return { ok: false, message: 'Image must be 5 MB or smaller.' };
  }
  return { ok: true, ext: file.type === 'image/png' ? 'png' : 'jpg' };
}

export function buildIdPhotoStoragePath(params: {
  examId: string;
  studentUid: string;
  kind: 'selfie' | 'id';
  ext: 'jpg' | 'png';
}): string {
  return `idPhotos/${params.examId}/${params.studentUid}/${params.kind}.${params.ext}`;
}

export function formatVerificationStatus(status: VerificationStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending review';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Needs resubmit';
  }
}

export function validateReviewDecision(params: {
  decision: 'approved' | 'rejected';
  reviewNote: string;
}): { ok: true; note: string } | { ok: false; message: string } {
  const note = params.reviewNote.trim();
  if (note.length > 500) {
    return { ok: false, message: 'Review note must be 500 characters or fewer.' };
  }
  if (params.decision === 'rejected' && note.length < 3) {
    return {
      ok: false,
      message: 'Enter a short reason (at least 3 characters) when rejecting verification.',
    };
  }
  return { ok: true, note };
}
