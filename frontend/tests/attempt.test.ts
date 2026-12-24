import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  computeClockOffsetMs,
  computeMidpointClockOffsetMs,
  computeRemainingMs,
  formatAttemptStatus,
  formatCountdown,
  getTimerUrgency,
  isResponseAnswered,
} from '../src/utils/attemptTimer';

test('computeClockOffsetMs and computeRemainingMs adjust for client clock skew', () => {
  // Server is 30 seconds ahead of client clock
  const offset = computeClockOffsetMs(1_030_000, 1_000_000);
  assert.equal(offset, 30_000);

  const remaining = computeRemainingMs({
    expiresAtMs: 1_090_000,
    clientNowMs: 1_000_000,
    clockOffsetMs: offset,
  });
  assert.equal(remaining, 60_000);

  // Clamps to 0 when expired
  assert.equal(
    computeRemainingMs({
      expiresAtMs: 1_020_000,
      clientNowMs: 1_000_000,
      clockOffsetMs: offset,
    }),
    0
  );
});

test('computeMidpointClockOffsetMs accounts for round-trip network latency', () => {
  // Request sent at 1000, response received at 1400 (midpoint 1200). Server was at 1250 -> +50ms offset.
  assert.equal(computeMidpointClockOffsetMs(1_250, 1_000, 1_400), 50);
  // Client clock 10s ahead of server
  assert.equal(computeMidpointClockOffsetMs(1_000_000, 1_009_900, 1_010_100), -10_000);
});

test('formatCountdown formats MM:SS and H:MM:SS cleanly', () => {
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(65_000), '01:05');
  assert.equal(formatCountdown(3_605_000), '1:00:05');
});

test('getTimerUrgency classifies normal, warning, and critical thresholds', () => {
  assert.equal(getTimerUrgency(10 * 60_000), 'normal');
  assert.equal(getTimerUrgency(5 * 60_000), 'warning');
  assert.equal(getTimerUrgency(60_000), 'critical');
});

test('isResponseAnswered checks MCQ choice and trimmed text answers', () => {
  assert.equal(
    isResponseAnswered({ type: 'mcq', selectedOptionId: null, textAnswer: 'hello' }),
    false
  );
  assert.equal(
    isResponseAnswered({ type: 'mcq', selectedOptionId: 'opt_a', textAnswer: '' }),
    true
  );
  assert.equal(
    isResponseAnswered({ type: 'essay', selectedOptionId: 'opt_a', textAnswer: '   ' }),
    false
  );
  assert.equal(
    isResponseAnswered({ type: 'short_answer', selectedOptionId: null, textAnswer: '42' }),
    true
  );
});

test('formatAttemptStatus returns clean labels', () => {
  assert.equal(formatAttemptStatus('in_progress'), 'In progress');
  assert.equal(formatAttemptStatus('submitted'), 'Submitted');
  assert.equal(formatAttemptStatus('expired'), 'Expired');
});

test('attemptService performs no direct client-side Firestore writes', () => {
  const servicePath = path.resolve(import.meta.dirname, '../src/services/attemptService.ts');
  const source = fs.readFileSync(servicePath, 'utf8');
  assert.doesNotMatch(source, /\b(setDoc|updateDoc|addDoc|deleteDoc)\b/);
});
