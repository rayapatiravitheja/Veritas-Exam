import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  buildGradesCsv,
  escapeCsvCell,
  formatScore,
  isAttemptGradable,
  validateWrittenScoreInput,
} from '../src/utils/gradingUtils';

test('formatScore formats null and scored values cleanly', () => {
  assert.equal(formatScore(null, 10), '—');
  assert.equal(formatScore(8.5, 10), '8.5 / 10');
  assert.equal(formatScore(5, null), '5');
});

test('isAttemptGradable allows finalized attempts only', () => {
  assert.equal(isAttemptGradable('in_progress'), false);
  assert.equal(isAttemptGradable('submitted'), true);
  assert.equal(isAttemptGradable('expired'), true);
  assert.equal(isAttemptGradable('terminated'), true);
});

test('validateWrittenScoreInput guards bounds and feedback length', () => {
  assert.equal(
    validateWrittenScoreInput({ rawScore: '', maxPoints: 10, feedback: '' }).ok,
    false
  );
  assert.equal(
    validateWrittenScoreInput({ rawScore: '-1', maxPoints: 10, feedback: '' }).ok,
    false
  );
  assert.equal(
    validateWrittenScoreInput({ rawScore: '11', maxPoints: 10, feedback: '' }).ok,
    false
  );
  assert.equal(
    validateWrittenScoreInput({ rawScore: '7.5', maxPoints: 10, feedback: 'Good work' }).ok,
    true
  );
});

test('escapeCsvCell neutralizes spreadsheet formulas and quotes delimiters', () => {
  assert.equal(escapeCsvCell('Alice'), 'Alice');
  assert.equal(escapeCsvCell('Smith, Alice'), '"Smith, Alice"');
  assert.equal(escapeCsvCell('Say "hi"'), '"Say ""hi"""');
  assert.equal(escapeCsvCell('=cmd|"/C calc"!A0'), '"\'=cmd|""/C calc""!A0"');
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(12.5), '12.5');
});

test('buildGradesCsv outputs header and properly escaped attempt rows', () => {
  const csv = buildGradesCsv([
    {
      attemptId: 'att-1',
      studentName: 'Ada, Lovelace',
      studentEmail: 'ada@example.com',
      status: 'submitted',
      mcqScore: 8,
      writtenScore: 9.5,
      totalScore: 17.5,
      maxPoints: 20,
      published: true,
      submittedAt: new Date(Date.UTC(2026, 0, 15, 12, 0, 0)),
    },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(
    lines[0],
    'Student Name,Student Email,Attempt ID,Status,MCQ Score,Written Score,Total Score,Max Points,Published,Submitted At (ISO)'
  );
  assert.equal(
    lines[1],
    '"Ada, Lovelace",ada@example.com,att-1,submitted,8,9.5,17.5,20,yes,2026-01-15T12:00:00.000Z'
  );
});

test('gradingService performs no direct client-side Firestore writes', () => {
  const srcPath = path.resolve(import.meta.dirname, '../src/services/gradingService.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  assert.doesNotMatch(src, /\b(setDoc|updateDoc|addDoc|deleteDoc)\b/);
});
