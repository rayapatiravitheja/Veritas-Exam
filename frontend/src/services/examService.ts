import { supabase } from '../supabase';
import type {
  AssignStudentsResult,
  CorrectQuestionResult,
  ExamAssignment,
  ExamQuestionWithKey,
  ExamStatus,
  ExamSummary,
  McqOption,
  QuestionCorrectionLog,
  QuestionType,
  StudentAccommodation,
  StudentAssignedExam,
} from '../types/exam';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) return value;
  return null;
}

function isExamStatus(value: unknown): value is ExamStatus {
  return value === 'draft' || value === 'published' || value === 'closed';
}

function isQuestionType(value: unknown): value is QuestionType {
  return value === 'mcq' || value === 'short_answer' || value === 'essay';
}

function parseOptions(value: unknown): McqOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is { id: string; text: string } =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Record<string, unknown>).id === 'string' &&
        typeof (item as Record<string, unknown>).text === 'string'
    )
    .map((opt) => ({ id: opt.id, text: opt.text }));
}

function mapExamRow(row: Record<string, unknown>): ExamSummary {
  return {
    id: String(row.id ?? ''),
    title: typeof row.title === 'string' ? row.title : '',
    description: typeof row.description === 'string' ? row.description : '',
    teacherUid: typeof row.teacher_uid === 'string' ? row.teacher_uid : '',
    status: isExamStatus(row.status) ? row.status : 'draft',
    durationMinutes: typeof row.duration_minutes === 'number' ? row.duration_minutes : 60,
    opensAt: toDate(row.opens_at),
    closesAt: toDate(row.closes_at),
    questionCount: typeof row.question_count === 'number' ? row.question_count : 0,
    totalPoints: typeof row.total_points === 'number' ? Number(row.total_points) : 0,
    assignedStudentCount:
      typeof row.assigned_student_count === 'number' ? row.assigned_student_count : 0,
    createdAt: toDate(row.created_at),
    updatedAt: toDate(row.updated_at),
  };
}

export async function listTeacherExams(teacherUid: string): Promise<ExamSummary[]> {
  const { data, error } = await supabase
    .from('exams')
    .select('*')
    .eq('teacher_uid', teacherUid)
    .order('updated_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => mapExamRow(row as Record<string, unknown>));
}

export async function getExamById(
  examId: string,
  _teacherUid?: string
): Promise<ExamSummary | null> {
  void _teacherUid;
  const { data, error } = await supabase
    .from('exams')
    .select('*')
    .eq('id', examId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return mapExamRow(data as Record<string, unknown>);
}

export async function listExamQuestionsWithKeys(
  examId: string,
  _teacherUid?: string
): Promise<ExamQuestionWithKey[]> {
  void _teacherUid;
  const [qRes, kRes] = await Promise.all([
    supabase
      .from('questions')
      .select('*')
      .eq('exam_id', examId)
      .order('order_index', { ascending: true }),
    supabase.from('answer_keys').select('*').eq('exam_id', examId),
  ]);

  if (qRes.error) throw qRes.error;
  if (kRes.error) throw kRes.error;

  const keyByQuestionId = new Map<string, Record<string, unknown>>();
  for (const row of kRes.data ?? []) {
    const r = row as Record<string, unknown>;
    if (typeof r.question_id === 'string') {
      keyByQuestionId.set(r.question_id, r);
    }
  }

  return (qRes.data ?? []).map((row) => {
    const q = row as Record<string, unknown>;
    const id = String(q.id ?? '');
    const keyData = keyByQuestionId.get(id);
    return {
      id,
      type: isQuestionType(q.type) ? q.type : 'short_answer',
      prompt: typeof q.prompt === 'string' ? q.prompt : '',
      options: parseOptions(q.options),
      points: typeof q.points === 'number' ? Number(q.points) : 1,
      order: typeof q.order_index === 'number' ? q.order_index : 0,
      correctOptionId:
        keyData && typeof keyData.correct_option_id === 'string'
          ? keyData.correct_option_id
          : null,
      rubricNotes: keyData && typeof keyData.rubric === 'string' ? keyData.rubric : '',
    };
  });
}

export async function listExamAssignments(
  examId: string,
  _teacherUid?: string
): Promise<ExamAssignment[]> {
  void _teacherUid;
  const { data, error } = await supabase
    .from('assignments')
    .select('*')
    .eq('exam_id', examId)
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const studentEmail = typeof r.student_email === 'string' ? r.student_email : '';
    const studentName = typeof r.student_name === 'string' ? r.student_name : '';
    return {
      studentUid: String(r.student_uid ?? ''),
      email: studentEmail,
      name: studentName,
      studentEmail,
      studentName,
      assignedByUid: typeof r.assigned_by === 'string' ? r.assigned_by : '',
      assignedAt: toDate(r.created_at),
    };
  });
}

export async function listStudentAssignedExams(
  studentUid: string
): Promise<StudentAssignedExam[]> {
  const { data: assignments, error } = await supabase
    .from('assignments')
    .select('exam_id, created_at')
    .eq('student_uid', studentUid)
    .limit(100);

  if (error) throw error;
  if (!assignments || assignments.length === 0) return [];

  const examIds = assignments.map((a) => a.exam_id);
  const { data: examsData, error: examsError } = await supabase
    .from('exams')
    .select('*')
    .in('id', examIds)
    .neq('status', 'draft');

  if (examsError) throw examsError;

  const examMap = new Map<string, ExamSummary>();
  for (const row of examsData ?? []) {
    const mapped = mapExamRow(row as Record<string, unknown>);
    examMap.set(mapped.id, mapped);
  }

  return assignments
    .map((a): StudentAssignedExam | null => {
      const exam = examMap.get(a.exam_id);
      if (!exam) return null;
      return {
        examId: exam.id,
        title: exam.title,
        description: exam.description,
        status: exam.status,
        durationMinutes: exam.durationMinutes,
        opensAt: exam.opensAt,
        closesAt: exam.closesAt,
        questionCount: exam.questionCount,
        totalPoints: exam.totalPoints,
        assignedAt: toDate(a.created_at),
      };
    })
    .filter((item): item is StudentAssignedExam => item !== null);
}

export async function createExamCall(payload: {
  title: string;
  description: string;
  durationMinutes: number;
  opensAt?: string | null;
  closesAt?: string | null;
  opensAtMs?: number;
  closesAtMs?: number;
}): Promise<{ examId: string }> {
  const { data, error } = await supabase.functions.invoke('create-exam', {
    body: payload,
  });
  if (error) throw error;
  return data;
}

export async function updateExamCall(payload: {
  examId: string;
  title?: string;
  description?: string;
  durationMinutes?: number;
  opensAtMs?: number;
  closesAtMs?: number;
  status?: ExamStatus;
}): Promise<{ examId: string; status: ExamStatus }> {
  const { data, error } = await supabase.functions.invoke('update-exam', {
    body: payload,
  });
  if (error) throw error;
  return data;
}

export async function deleteExamCall(examId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-exam', {
    body: { examId },
  });
  if (error) throw error;
}

export async function saveQuestionCall(payload: {
  examId: string;
  questionId?: string;
  type: QuestionType;
  prompt: string;
  options: McqOption[];
  points: number;
  order?: number;
  correctOptionId: string | null;
  rubric?: string;
  rubricNotes?: string;
}): Promise<{
  questionId: string;
  questionCount: number;
  totalPoints: number;
}> {
  const { data, error } = await supabase.functions.invoke('save-question', {
    body: payload,
  });
  if (error) throw error;
  return data;
}

export async function deleteQuestionCall(
  examId: string,
  questionId: string
): Promise<{ questionCount: number; totalPoints: number }> {
  const { data, error } = await supabase.functions.invoke('delete-question', {
    body: { examId, questionId },
  });
  if (error) throw error;
  return data;
}

export async function assignStudentsToExamCall(
  examId: string,
  studentEmails: string[]
): Promise<AssignStudentsResult> {
  const { data, error } = await supabase.functions.invoke('assign-students', {
    body: { examId, studentEmails },
  });
  if (error) throw error;
  return data;
}

export async function removeStudentAssignmentCall(
  examId: string,
  studentUid: string
): Promise<void> {
  const { error } = await supabase.functions.invoke('remove-assignment', {
    body: { examId, studentUid },
  });
  if (error) throw error;
}

export async function listQuestionCorrectionLogs(
  examId: string,
  _teacherUid?: string
): Promise<QuestionCorrectionLog[]> {
  void _teacherUid;
  // Correction logs are stored if a correction_logs table is added; return empty list safely if not queried directly.
  void examId;
  return [];
}

export async function correctExamQuestionCall(payload: {
  examId: string;
  questionId: string;
  type: QuestionType;
  prompt: string;
  options: McqOption[];
  points: number;
  order?: number;
  correctOptionId: string | null;
  rubric?: string;
  rubricNotes?: string;
  reason: string;
}): Promise<CorrectQuestionResult> {
  const { data, error } = await supabase.functions.invoke('correct-question', {
    body: payload,
  });
  if (error) throw error;
  return data;
}

export async function listExamAccommodationsForTeacher(
  examId: string,
  _teacherUid?: string
): Promise<StudentAccommodation[]> {
  void _teacherUid;
  const { data, error } = await supabase
    .from('accommodations')
    .select('*')
    .eq('exam_id', examId)
    .limit(200);

  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      accommodationId: String(r.id ?? ''),
      examId: String(r.exam_id ?? examId),
      studentUid: String(r.student_uid ?? ''),
      teacherUid: '',
      waiveCamera: r.waive_camera === true,
      waiveMicrophone: r.waive_microphone === true,
      waiveFullscreen: r.waive_fullscreen === true,
      inPersonId: r.in_person_id === true,
      reason: typeof r.reason === 'string' ? r.reason : '',
      updatedAt: toDate(r.updated_at),
    };
  });
}

export async function getStudentAccommodationForExam(
  examId: string,
  studentUid: string
): Promise<StudentAccommodation | null> {
  const { data, error } = await supabase
    .from('accommodations')
    .select('*')
    .eq('exam_id', examId)
    .eq('student_uid', studentUid)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const r = data as Record<string, unknown>;
  return {
    accommodationId: String(r.id ?? ''),
    examId: String(r.exam_id ?? examId),
    studentUid: String(r.student_uid ?? studentUid),
    teacherUid: '',
    waiveCamera: r.waive_camera === true,
    waiveMicrophone: r.waive_microphone === true,
    waiveFullscreen: r.waive_fullscreen === true,
    inPersonId: r.in_person_id === true,
  };
}

export async function setStudentAccommodationCall(payload: {
  examId: string;
  studentUid: string;
  extraMinutes?: number;
  waiveCamera: boolean;
  waiveMicrophone?: boolean;
  waiveFullscreen: boolean;
  inPersonId?: boolean;
  reason?: string;
}): Promise<void> {
  const { error } = await supabase.functions.invoke('set-accommodation', {
    body: payload,
  });
  if (error) throw error;
}
