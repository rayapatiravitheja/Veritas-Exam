import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MAX_ID_PHOTO_BYTES,
  buildIdPhotoStoragePath,
  formatVerificationStatus,
  validateIdPhotoFile,
  validateReviewDecision,
} from '../src/utils/verificationValidation';

test('validateIdPhotoFile accepts JPEG/PNG under 5MB and rejects invalid files', () => {
  assert.deepEqual(validateIdPhotoFile({ type: 'image/jpeg', size: 1024 }), {
    ok: true,
    ext: 'jpg',
  });
  assert.deepEqual(validateIdPhotoFile({ type: 'image/png', size: 2048 }), {
    ok: true,
    ext: 'png',
  });
  assert.equal(validateIdPhotoFile(null).ok, false);
  assert.equal(validateIdPhotoFile({ type: 'application/pdf', size: 1024 }).ok, false);
  assert.equal(validateIdPhotoFile({ type: 'image/jpeg', size: 0 }).ok, false);
  assert.equal(validateIdPhotoFile({ type: 'image/png', size: MAX_ID_PHOTO_BYTES + 1 }).ok, false);
});

test('buildIdPhotoStoragePath formats confined path cleanly', () => {
  assert.equal(
    buildIdPhotoStoragePath({
      examId: 'exam-1',
      studentUid: 'student-1',
      kind: 'selfie',
      ext: 'jpg',
    }),
    'idPhotos/exam-1/student-1/selfie.jpg'
  );
  assert.equal(
    buildIdPhotoStoragePath({
      examId: 'exam-1',
      studentUid: 'student-1',
      kind: 'id',
      ext: 'png',
    }),
    'idPhotos/exam-1/student-1/id.png'
  );
});

test('validateReviewDecision requires a note when rejecting and allows empty on approve', () => {
  assert.equal(validateReviewDecision({ decision: 'approved', reviewNote: '' }).ok, true);
  assert.equal(validateReviewDecision({ decision: 'rejected', reviewNote: 'no' }).ok, false);
  assert.equal(
    validateReviewDecision({ decision: 'rejected', reviewNote: 'Blurry ID photo' }).ok,
    true
  );
});

test('formatVerificationStatus returns clear labels', () => {
  assert.equal(formatVerificationStatus('pending'), 'Pending review');
  assert.equal(formatVerificationStatus('approved'), 'Approved');
  assert.equal(formatVerificationStatus('rejected'), 'Needs resubmit');
});

test('verificationService performs no direct client-side Firestore writes', () => {
  const servicePath = path.resolve(import.meta.dirname, '../src/services/verificationService.ts');
  const source = fs.readFileSync(servicePath, 'utf8');
  assert.doesNotMatch(source, /\b(setDoc|updateDoc|addDoc|deleteDoc)\b/);
});
