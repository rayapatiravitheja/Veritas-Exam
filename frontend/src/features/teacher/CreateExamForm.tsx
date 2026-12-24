import { useState, type FormEvent } from 'react';
import { createExamCall } from '../../services/examService';
import { normalizeAuthError } from '../../utils/authValidation';
import { validateExamMetadata } from '../../utils/examValidation';

interface CreateExamFormProps {
  onCreated: (examId: string) => void;
  onCancel: () => void;
}

export function CreateExamForm({ onCreated, onCancel }: CreateExamFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [opensAt, setOpensAt] = useState('');
  const [closesAt, setClosesAt] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const check = validateExamMetadata({
      title,
      description,
      durationMinutes,
      opensAt,
      closesAt,
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setSubmitting(true);
    try {
      const result = await createExamCall(check.data);
      onCreated(result.examId);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not create exam. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="create-exam-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex items-center justify-between gap-4 mb-5">
        <div>
          <h2 id="create-exam-heading" className="text-base font-semibold text-slate-900">
            New draft exam
          </h2>
          <p className="text-sm text-slate-600">
            Add questions and assign students before publishing.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="exam-title" className="block text-sm font-medium text-slate-700">
              Exam title
            </label>
            <input
              id="exam-title"
              type="text"
              maxLength={160}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={submitting}
              placeholder="CS101 Midterm Examination"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
          <div>
            <label htmlFor="exam-duration" className="block text-sm font-medium text-slate-700">
              Duration (minutes)
            </label>
            <input
              id="exam-duration"
              type="number"
              min={1}
              max={480}
              step={1}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              disabled={submitting}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="exam-description" className="block text-sm font-medium text-slate-700">
            Instructions (optional)
          </label>
          <textarea
            id="exam-description"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
            placeholder="Share permitted materials, grading notes, or expectations."
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="exam-opens-at" className="block text-sm font-medium text-slate-700">
              Opens at (optional)
            </label>
            <input
              id="exam-opens-at"
              type="datetime-local"
              value={opensAt}
              onChange={(e) => setOpensAt(e.target.value)}
              disabled={submitting}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
          <div>
            <label htmlFor="exam-closes-at" className="block text-sm font-medium text-slate-700">
              Closes at (optional)
            </label>
            <input
              id="exam-closes-at"
              type="datetime-local"
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              disabled={submitting}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 disabled:opacity-60"
          >
            {submitting ? 'Creating…' : 'Create draft'}
          </button>
        </div>
      </form>
    </section>
  );
}
