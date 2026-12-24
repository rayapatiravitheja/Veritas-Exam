import type { QuestionType } from './exam';

export interface AttemptGrade {
  questionId: string;
  type: QuestionType;
  pointsAwarded: number;
  maxPoints: number;
  feedback: string;
  graderUid: string;
  gradedAt: Date | null;
}

export interface DataDeletionLog {
  id: string;
  hashedUid: string;
  ticket: string;
  deletedCounts: Record<string, number>;
  at: Date | null;
}

export interface ClientErrorLog {
  id: string;
  reporterUid: string;
  route: string;
  message: string;
  stack: string;
  at: Date | null;
}
