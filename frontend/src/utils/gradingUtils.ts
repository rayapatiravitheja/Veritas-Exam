import type { AttemptStatus, AttemptSummary } from '../types/attempt';

export function formatScore(score: number | null, maxPoints: number | null): string {
  if (score === null) return '—';
  if (maxPoints === null) return String(score);
  return `${score} / ${maxPoints}`;
}

export function isAttemptGradable(status: AttemptStatus): boolean {
  return status === 'submitted' || status === 'expired' || status === 'terminated';
}

export function validateWrittenScoreInput(params: {
  rawScore: string;
  maxPoints: number;
  feedback: string;
}):
  | { ok: true; pointsAwarded: number; feedback: string }
  | { ok: false; message: string } {
  const num = Number(params.rawScore);
  if (params.rawScore.trim() === '' || !Number.isFinite(num)) {
    return { ok: false, message: 'Enter a valid numeric score.' };
  }
  if (num < 0) {
    return { ok: false, message: 'Score cannot be negative.' };
  }
  if (num > params.maxPoints) {
    return { ok: false, message: `Score cannot exceed ${params.maxPoints} points.` };
  }
  const trimmedFeedback = params.feedback.trim();
  if (trimmedFeedback.length > 1000) {
    return { ok: false, message: 'Feedback must be 1,000 characters or fewer.' };
  }
  return {
    ok: true,
    pointsAwarded: Math.round(num * 100) / 100,
    feedback: trimmedFeedback,
  };
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildGradesCsv(
  attempts: readonly Pick<
    AttemptSummary,
    | 'attemptId'
    | 'studentName'
    | 'studentEmail'
    | 'status'
    | 'mcqScore'
    | 'writtenScore'
    | 'totalScore'
    | 'maxPoints'
    | 'published'
    | 'submittedAt'
  >[]
): string {
  const header = [
    'Student Name',
    'Student Email',
    'Attempt ID',
    'Status',
    'MCQ Score',
    'Written Score',
    'Total Score',
    'Max Points',
    'Published',
    'Submitted At (ISO)',
  ];
  const rows = attempts.map((a) => [
    escapeCsvCell(a.studentName),
    escapeCsvCell(a.studentEmail),
    escapeCsvCell(a.attemptId),
    escapeCsvCell(a.status),
    escapeCsvCell(a.mcqScore),
    escapeCsvCell(a.writtenScore),
    escapeCsvCell(a.totalScore),
    escapeCsvCell(a.maxPoints),
    escapeCsvCell(a.published ? 'yes' : 'no'),
    escapeCsvCell(a.submittedAt ? a.submittedAt.toISOString() : ''),
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
