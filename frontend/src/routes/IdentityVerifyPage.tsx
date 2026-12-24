import { Link, useParams } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { IdentityCheckPanel } from '../features/student/IdentityCheckPanel';

export function IdentityVerifyPage() {
  const { examId } = useParams<{ examId: string }>();

  return (
    <AppShell
      title="Identity verification"
      subtitle="Upload your selfie and ID photo for manual review by your teacher."
    >
      <div className="mb-5">
        <Link
          to="/student"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
        >
          Back to my exams
        </Link>
      </div>
      {examId ? (
        <IdentityCheckPanel examId={examId} />
      ) : (
        <p className="text-sm text-slate-600">Invalid exam link.</p>
      )}
    </AppShell>
  );
}
