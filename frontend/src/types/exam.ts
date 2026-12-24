export type ExamStatus = 'draft' | 'published' | 'closed';

export type QuestionType = 'mcq' | 'short_answer' | 'essay';

export interface McqOption {
  id: string;
  text: string;
}

export interface ExamSummary {
  id: string;
  title: string;
  description: string;
  teacherUid: string;
  status: ExamStatus;
  durationMinutes: number;
  opensAt: Date | null;
  closesAt: Date | null;
  questionCount: number;
  totalPoints: number;
  assignedStudentCount: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: McqOption[];
  points: number;
  order: number;
}

export interface ExamQuestionWithKey extends ExamQuestion {
  correctOptionId: string | null;
  rubricNotes: string;
}

export interface ExamAssignment {
  studentUid: string;
  email: string;
  name: string;
  assignedByUid: string;
  assignedAt: Date | null;
}

export interface StudentAssignedExam {
  examId: string;
  title: string;
  description: string;
  status: ExamStatus;
  durationMinutes: number;
  opensAt: Date | null;
  closesAt: Date | null;
  questionCount: number;
  totalPoints: number;
  assignedAt: Date | null;
}

export interface AssignStudentsResult {
  assigned: { uid: string; email: string; name: string }[];
  skipped: { email: string; reason: string }[];
}

export interface QuestionCorrectionLog {
  id: string;
  qid: string;
  reason: string;
  actor: string;
  regradedAttempts: number;
  at: Date | null;
}

export interface CorrectQuestionResult {
  examId: string;
  questionId: string;
  logId: string;
  totalPoints: number;
  regradedAttempts: number;
}

export interface StudentAccommodation {
  accommodationId: string;
  examId: string;
  teacherUid: string;
  studentUid: string;
  waiveCamera: boolean;
  waiveMicrophone: boolean;
  waiveFullscreen: boolean;
  inPersonId: boolean;
}


