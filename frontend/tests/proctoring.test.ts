import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildSnapshotStoragePath,
  computeRmsLevel,
  filterProctoringViolations,
  formatReviewStatus,
  formatSeverity,
  formatViolationType,
  shouldTriggerCooldown,
  validateTeacherActionMessage,
} from '../src/utils/proctoringUtils';

test('buildSnapshotStoragePath produces confined paths under snapshots/', () => {
  assert.equal(
    buildSnapshotStoragePath({
      examId: 'exam-1',
      attemptId: 'exam-1_stu-1',
      fileId: 'snap_12345',
      ext: 'jpg',
    }),
    'snapshots/exam-1/exam-1_stu-1/snap_12345.jpg'
  );
  assert.equal(
    buildSnapshotStoragePath({
      examId: 'exam-1',
      attemptId: 'exam-1_stu-1',
      fileId: '../evil/file',
      ext: 'png',
    }),
    'snapshots/exam-1/exam-1_stu-1/evilfile.png'
  );
});

test('computeRmsLevel calculates accurate audio RMS levels', () => {
  assert.equal(computeRmsLevel([]), 0);
  assert.equal(computeRmsLevel([0, 0, 0, 0]), 0);
  assert.equal(Math.round(computeRmsLevel([0.5, -0.5, 0.5, -0.5]) * 100) / 100, 0.5);
});

test('shouldTriggerCooldown enforces cooldown windows cleanly', () => {
  assert.equal(shouldTriggerCooldown({ lastTriggeredMs: undefined, nowMs: 1000, cooldownMs: 5000 }), true);
  assert.equal(shouldTriggerCooldown({ lastTriggeredMs: 1000, nowMs: 4000, cooldownMs: 5000 }), false);
  assert.equal(shouldTriggerCooldown({ lastTriggeredMs: 1000, nowMs: 6000, cooldownMs: 5000 }), true);
});

test('validateTeacherActionMessage enforces 3-500 char bounds', () => {
  assert.equal(validateTeacherActionMessage('  ', 'Warning').ok, false);
  assert.equal(validateTeacherActionMessage('hi', 'Warning').ok, false);
  assert.equal(validateTeacherActionMessage('Stay on the exam tab.', 'Warning').ok, true);
  assert.equal(validateTeacherActionMessage('a'.repeat(501), 'Reason').ok, false);
});

test('formatting helpers return clear labels', () => {
  assert.equal(formatViolationType('tab_hidden'), 'Tab switched');
  assert.equal(formatSeverity('high'), 'High');
  assert.equal(formatReviewStatus('pending'), 'Pending review');
});

test('filterProctoringViolations filters by review status, severity, and search text', () => {
  const sample = [
    {
      review: 'pending' as const,
      severity: 'high' as const,
      studentName: 'Ada Lovelace',
      studentEmail: 'ada@example.com',
      message: 'Tab hidden during exam',
    },
    {
      review: 'dismissed' as const,
      severity: 'low' as const,
      studentName: 'Grace Hopper',
      studentEmail: 'grace@example.com',
      message: 'Brief window blur',
    },
  ];
  assert.equal(
    filterProctoringViolations(sample, { review: 'all', severity: 'all', search: '' }).length,
    2
  );
  assert.equal(
    filterProctoringViolations(sample, { review: 'pending', severity: 'all', search: '' }).length,
    1
  );
  assert.equal(
    filterProctoringViolations(sample, { review: 'all', severity: 'high', search: 'ada' }).length,
    1
  );
  assert.equal(
    filterProctoringViolations(sample, { review: 'pending', severity: 'low', search: '' }).length,
    0
  );
});

test('proctoringService performs no direct client-side Firestore writes', () => {
  const srcPath = path.resolve(import.meta.dirname, '../src/services/proctoringService.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  assert.doesNotMatch(src, /\b(setDoc|updateDoc|addDoc|deleteDoc)\b/);
});
