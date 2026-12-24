import { AppShell } from '../components/AppShell';
import { TeacherExamsList } from '../features/teacher/TeacherExamsList';

export function TeacherPage() {
  return (
    <AppShell
      title="Exams"
      subtitle="Create timed exams, manage questions and answer keys, and assign students."
    >
      <TeacherExamsList />
    </AppShell>
  );
}
