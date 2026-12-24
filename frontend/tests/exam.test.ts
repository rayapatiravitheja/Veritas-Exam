import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  formatAccommodationLabels,
  formatDuration,
  getPublishReadiness,
  parseStudentEmailList,
  validateCorrectionReason,
  validateExamMetadata,
  validateQuestionForm,
} from '../src/utils/examValidation';

test('validateExamMetadata enforces title, duration bounds, and valid schedule order', () => {
  const valid = validateExamMetadata({
    title: '  Physics Quiz  ',
    description: 'Unit 2',
    durationMinutes: '45',
    opensAt: '2027-03-01T09:00',
    closesAt: '2027-03-01T10:30',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'Physics Quiz');
    assert.equal(valid.data.durationMinutes, 45);
  }

  assert.equal(
    validateExamMetadata({
      title: '',
      description: '',
      durationMinutes: '45',
      opensAt: '',
      closesAt: '',
    }).ok,
    false
  );
  assert.equal(
    validateExamMetadata({
      title: 'Quiz',
      description: '',
      durationMinutes: '0',
      opensAt: '',
      closesAt: '',
    }).ok,
    false
  );
  assert.equal(
    validateExamMetadata({
      title: 'Bad Window',
      description: '',
      durationMinutes: '30',
      opensAt: '2027-03-01T12:00',
      closesAt: '2027-03-01T11:00',
    }).ok,
    false
  );
});

test('validateQuestionForm guards MCQ options and accepts written questions', () => {
  const goodMcq = validateQuestionForm({
    type: 'mcq',
    prompt: 'Select the prime number.',
    options: [
      { id: 'a', text: '4' },
      { id: 'b', text: '7' },
    ],
    correctOptionId: 'b',
    points: '2',
    rubricNotes: '',
  });
  assert.equal(goodMcq.ok, true);

  assert.equal(
    validateQuestionForm({
      type: 'mcq',
      prompt: 'Missing correct option',
      options: [
        { id: 'a', text: '4' },
        { id: 'b', text: '7' },
      ],
      correctOptionId: null,
      points: '2',
      rubricNotes: '',
    }).ok,
    false
  );

  const essay = validateQuestionForm({
    type: 'essay',
    prompt: 'Discuss equilibrium.',
    options: [],
    correctOptionId: null,
    points: '10.5',
    rubricNotes: 'Key definitions required.',
  });
  assert.equal(essay.ok, true);
});

test('getPublishReadiness blocks empty exams and MCQs missing answer keys', () => {
  assert.equal(getPublishReadiness([]).canPublish, false);
  assert.equal(
    getPublishReadiness([
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Q1',
        options: [
          { id: 'a', text: '1' },
          { id: 'b', text: '2' },
        ],
        points: 1,
        order: 0,
        correctOptionId: null,
        rubricNotes: '',
      },
    ]).canPublish,
    false
  );
  assert.equal(
    getPublishReadiness([
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Q1',
        options: [
          { id: 'a', text: '1' },
          { id: 'b', text: '2' },
        ],
        points: 1,
        order: 0,
        correctOptionId: 'a',
        rubricNotes: '',
      },
    ]).canPublish,
    true
  );
});

test('parseStudentEmailList dedupes, normalizes, and flags invalid entries', () => {
  const result = parseStudentEmailList('Alice@Test.edu, bob@test.edu\nalice@test.edu not-an-email');
  assert.deepEqual(result.emails, ['alice@test.edu', 'bob@test.edu']);
  assert.deepEqual(result.invalid, ['not-an-email']);
});

test('formatDuration renders clean labels', () => {
  assert.equal(formatDuration(45), '45 min');
  assert.equal(formatDuration(60), '1 hr');
  assert.equal(formatDuration(90), '1 hr 30 min');
});

test('validateCorrectionReason enforces 10 to 1000 character trimmed reason', () => {
  assert.equal(validateCorrectionReason('   short   ').ok, false);
  assert.equal(validateCorrectionReason('x'.repeat(1001)).ok, false);
  const valid = validateCorrectionReason('  Fixed ambiguous wording on option B.  ');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.reason, 'Fixed ambiguous wording on option B.');
  }
});

test('formatAccommodationLabels returns active waiver labels only', () => {
  assert.deepEqual(formatAccommodationLabels(null), []);
  assert.deepEqual(
    formatAccommodationLabels({
      waiveCamera: true,
      waiveMicrophone: false,
      waiveFullscreen: true,
      inPersonId: true,
    }),
    ['No camera', 'No fullscreen', 'In-person ID']
  );
});

test('examService performs no direct client-side Firestore writes', () => {
  const servicePath = path.resolve(import.meta.dirname, '../src/services/examService.ts');
  const source = fs.readFileSync(servicePath, 'utf8');
  assert.doesNotMatch(source, /\b(setDoc|updateDoc|addDoc|deleteDoc)\b/);
});
