import type { McqOption, QuestionType } from './exam';

export type AttemptStatus = 'in_progress' | 'submitted' | 'expired' | 'terminated';

export interface AttemptSummary {
  attemptId: string;
  examId: string;
  examTitle: string;
  teacherUid: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  status: AttemptStatus;
  startedAt: Date | null;
  expiresAt: Date | null;
  submittedAt: Date | null;
  durationMinutes: number;
  questionCount: number;
  savedCount: number;
  violationCount: number;
  warningCount: number;
  lastWarningMessage: string;
  terminatedReason: string;
  mcqScore: number | null;
  writtenScore: number | null;
  totalScore: number | null;
  maxPoints: number | null;
  published: boolean;
  publishedAt: Date | null;
}

export interface AttemptQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: McqOption[];
  points: number;
  order: number;
}

export interface AttemptResponseItem {
  questionId: string;
  type: QuestionType;
  selectedOptionId: string | null;
  textAnswer: string;
  savedAtMs: number;
}

export interface StartAttemptPayload {
  attemptId: string;
  examId: string;
  serverNowMs: number;
  attempt: {
    status: AttemptStatus;
    examTitle: string;
    durationMinutes: number;
    startedAtMs: number;
    expiresAtMs: number;
    submittedAtMs: number | null;
    questionOrder: string[];
    savedCount: number;
  };
  questions: AttemptQuestion[];
  responses: AttemptResponseItem[];
}

export interface SaveAnswerResult {
  savedAtMs: number;
  savedCount: number;
  isAnswered: boolean;
}

export interface SubmitAttemptResult {
  status: AttemptStatus;
  submittedAtMs: number;
  alreadyFinal: boolean;
}
