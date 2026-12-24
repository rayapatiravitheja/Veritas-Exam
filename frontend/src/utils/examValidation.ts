import type {
  ExamQuestionWithKey,
  ExamStatus,
  McqOption,
  QuestionType,
  StudentAccommodation,
} from '../types/exam';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatExamStatus(status: ExamStatus): string {
  switch (status) {
    case 'draft':
      return 'Draft';
    case 'published':
      return 'Published';
    case 'closed':
      return 'Closed';
  }
}

export function formatQuestionType(type: QuestionType): string {
  switch (type) {
    case 'mcq':
      return 'Multiple choice';
    case 'short_answer':
      return 'Short answer';
    case 'essay':
      return 'Essay';
  }
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

export function canEditExamContent(status: ExamStatus): boolean {
  return status === 'draft';
}

export function validateExamMetadata(input: {
  title: string;
  description: string;
  durationMinutes: string;
  opensAt: string;
  closesAt: string;
}):
  | {
      ok: true;
      data: {
        title: string;
        description: string;
        durationMinutes: number;
        opensAt: string | null;
        closesAt: string | null;
      };
    }
  | { ok: false; message: string } {
  const title = input.title.trim();
  if (title.length < 1) {
    return { ok: false, message: 'Enter an exam title.' };
  }
  if (title.length > 160) {
    return { ok: false, message: 'Exam title must be 160 characters or fewer.' };
  }
  const description = input.description.trim();
  if (description.length > 2000) {
    return { ok: false, message: 'Description must be 2000 characters or fewer.' };
  }
  const durationMinutes = Number(input.durationMinutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 480) {
    return { ok: false, message: 'Duration must be a whole number between 1 and 480 minutes.' };
  }

  const opensAt = input.opensAt.trim() ? new Date(input.opensAt).toISOString() : null;
  const closesAt = input.closesAt.trim() ? new Date(input.closesAt).toISOString() : null;

  if (opensAt && Number.isNaN(Date.parse(opensAt))) {
    return { ok: false, message: 'Enter a valid opening date and time.' };
  }
  if (closesAt && Number.isNaN(Date.parse(closesAt))) {
    return { ok: false, message: 'Enter a valid closing date and time.' };
  }
  if (opensAt && closesAt && Date.parse(closesAt) <= Date.parse(opensAt)) {
    return { ok: false, message: 'Closing time must be after opening time.' };
  }

  return {
    ok: true,
    data: { title, description, durationMinutes, opensAt, closesAt },
  };
}

export function validateQuestionForm(input: {
  type: QuestionType;
  prompt: string;
  options: McqOption[];
  correctOptionId: string | null;
  points: string;
  rubricNotes: string;
}):
  | {
      ok: true;
      data: {
        type: QuestionType;
        prompt: string;
        options: McqOption[];
        correctOptionId: string | null;
        points: number;
        rubricNotes: string;
      };
    }
  | { ok: false; message: string } {
  const prompt = input.prompt.trim();
  if (prompt.length < 1) {
    return { ok: false, message: 'Enter a question prompt.' };
  }
  if (prompt.length > 4000) {
    return { ok: false, message: 'Prompt must be 4000 characters or fewer.' };
  }
  const points = Number(input.points);
  if (!Number.isFinite(points) || points < 0.5 || points > 1000) {
    return { ok: false, message: 'Points must be between 0.5 and 1000.' };
  }
  const rubricNotes = input.rubricNotes.trim();
  if (rubricNotes.length > 4000) {
    return { ok: false, message: 'Rubric notes must be 4000 characters or fewer.' };
  }

  if (input.type === 'mcq') {
    const cleaned = input.options.map((opt) => ({
      id: opt.id.trim(),
      text: opt.text.trim(),
    }));
    if (cleaned.length < 2) {
      return { ok: false, message: 'Add at least 2 answer choices for a multiple-choice question.' };
    }
    if (cleaned.length > 10) {
      return { ok: false, message: 'Multiple-choice questions support up to 10 choices.' };
    }
    if (cleaned.some((opt) => !opt.id || !opt.text)) {
      return { ok: false, message: 'Every answer choice must have text.' };
    }
    if (cleaned.some((opt) => opt.text.length > 500)) {
      return { ok: false, message: 'Each choice must be 500 characters or fewer.' };
    }
    const ids = new Set(cleaned.map((opt) => opt.id));
    if (ids.size !== cleaned.length) {
      return { ok: false, message: 'Answer choice IDs must be unique.' };
    }
    if (!input.correctOptionId || !ids.has(input.correctOptionId)) {
      return { ok: false, message: 'Select the correct answer choice.' };
    }
    return {
      ok: true,
      data: {
        type: 'mcq',
        prompt,
        options: cleaned,
        correctOptionId: input.correctOptionId,
        points: Math.round(points * 100) / 100,
        rubricNotes,
      },
    };
  }

  return {
    ok: true,
    data: {
      type: input.type,
      prompt,
      options: [],
      correctOptionId: null,
      points: Math.round(points * 100) / 100,
      rubricNotes,
    },
  };
}

export function validateCorrectionReason(
  raw: string
): { ok: true; reason: string } | { ok: false; message: string } {
  const reason = raw.trim();
  if (reason.length < 10) {
    return { ok: false, message: 'Provide a correction reason of at least 10 characters.' };
  }
  if (reason.length > 1000) {
    return { ok: false, message: 'Correction reason must be 1000 characters or fewer.' };
  }
  return { ok: true, reason };
}

export function getPublishReadiness(questions: readonly ExamQuestionWithKey[]): {
  canPublish: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (questions.length < 1) {
    reasons.push('Add at least one question before publishing.');
  }
  const missingKeyCount = questions.filter(
    (q) =>
      q.type === 'mcq' &&
      (!q.correctOptionId || !q.options.some((opt) => opt.id === q.correctOptionId))
  ).length;
  if (missingKeyCount > 0) {
    reasons.push(`${missingKeyCount} multiple-choice question(s) need a valid correct answer.`);
  }
  return {
    canPublish: reasons.length === 0,
    reasons,
  };
}

export function parseStudentEmailList(raw: string): {
  emails: string[];
  invalid: string[];
} {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const unique = Array.from(new Set(tokens));
  const emails: string[] = [];
  const invalid: string[] = [];
  for (const token of unique) {
    if (EMAIL_REGEX.test(token) && token.length <= 254) {
      emails.push(token);
    } else {
      invalid.push(token);
    }
  }
  return { emails, invalid };
}

export function toDatetimeLocalValue(date: Date | null): string {
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function formatAccommodationLabels(
  accommodation: Pick<
    StudentAccommodation,
    'waiveCamera' | 'waiveMicrophone' | 'waiveFullscreen' | 'inPersonId'
  > | null | undefined
): string[] {
  if (!accommodation) return [];
  const labels: string[] = [];
  if (accommodation.waiveCamera) labels.push('No camera');
  if (accommodation.waiveMicrophone) labels.push('No mic');
  if (accommodation.waiveFullscreen) labels.push('No fullscreen');
  if (accommodation.inPersonId) labels.push('In-person ID');
  return labels;
}
