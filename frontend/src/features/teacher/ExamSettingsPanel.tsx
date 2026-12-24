import { useState, type FormEvent } from 'react';
import { deleteExamCall, updateExamCall } from '../../services/examService';
import type { ExamQuestionWithKey, ExamSummary } from '../../types/exam';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  getPublishReadiness,
  toDatetimeLocalValue,
  validateExamMetadata,
} from '../../utils/examValidation';

interface ExamSettingsPanelProps {
  exam: ExamSummary;
  questions: ExamQuestionWithKey[];
  onUpdated: () => Promise<void>;
  onDeleted: () => void;
}

export function ExamSettingsPanel({
  exam,
  questions,
  onUpdated,
  onDeleted,
}: ExamSettingsPanelProps) {
  const [title, setTitle] = useState(exam.title);
  const [description, setDescription] = useState(exam.description);
  const [durationMinutes, setDurationMinutes] = useState(String(exam.durationMinutes));
  const [opensAt, setOpensAt] = useState(toDatetimeLocalValue(exam.opensAt));
  const [closesAt, setClosesAt] = useState(toDatetimeLocalValue(exam.closesAt));

  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'publish' | 'close' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isDraft = exam.status === 'draft';
  const isPublished = exam.status === 'published';
  const readiness = getPublishReadiness(questions);

  async function handleSaveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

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

    setSaving(true);
    try {
      await updateExamCall({
        examId: exam.id,
        ...check.data,
      });
      await onUpdated();
      setSuccess('Exam settings saved.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not update exam settings.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmAction() {
    if (!confirmAction) return;
    setError(null);
    setSuccess(null);
    setTransitioning(true);
    try {
      if (confirmAction === 'publish') {
        await updateExamCall({ examId: exam.id, status: 'published' });
        await onUpdated();
        setSuccess('Exam published. Assigned students can now see it.');
      } else if (confirmAction === 'close') {
        await updateExamCall({ examId: exam.id, status: 'closed' });
        await onUpdated();
        setSuccess('Exam closed.');
      } else {
        await deleteExamCall(exam.id);
        onDeleted();
        return;
      }
      setConfirmAction(null);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not complete action.'));
    } finally {
      setTransitioning(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {success}
        </div>
      )}

      <form
        onSubmit={(e) => void handleSaveMetadata(e)}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        noValidate
      >
        <h2 className="text-base font-semibold text-slate-900">Exam settings</h2>
        {!isDraft && (
          <p className="text-sm text-slate-600">
            Settings are read-only once an exam has been published.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="settings-title" className="block text-sm font-medium text-slate-700">
              Exam title
            </label>
            <input
              id="settings-title"
              type="text"
              maxLength={160}
              disabled={!isDraft || saving}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
          <div>
            <label htmlFor="settings-duration" className="block text-sm font-medium text-slate-700">
              Duration (minutes)
            </label>
            <input
              id="settings-duration"
              type="number"
              min={1}
              max={480}
              step={1}
              disabled={!isDraft || saving}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="settings-description" className="block text-sm font-medium text-slate-700">
            Instructions
          </label>
          <textarea
            id="settings-description"
            rows={3}
            maxLength={2000}
            disabled={!isDraft || saving}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-opens" className="block text-sm font-medium text-slate-700">
              Opens at
            </label>
            <input
              id="settings-opens"
              type="datetime-local"
              disabled={!isDraft || saving}
              value={opensAt}
              onChange={(e) => setOpensAt(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
          <div>
            <label htmlFor="settings-closes" className="block text-sm font-medium text-slate-700">
              Closes at
            </label>
            <input
              id="settings-closes"
              type="datetime-local"
              disabled={!isDraft || saving}
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        {isDraft && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        )}
      </form>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-slate-900">Lifecycle</h3>

        {isDraft && (
          <div className="space-y-3">
            {!readiness.canPublish && (
              <ul className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 space-y-1">
                {readiness.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!readiness.canPublish || transitioning}
                onClick={() => setConfirmAction('publish')}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Publish exam
              </button>
              <button
                type="button"
                disabled={transitioning}
                onClick={() => setConfirmAction('delete')}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                Delete draft
              </button>
            </div>
          </div>
        )}

        {isPublished && (
          <button
            type="button"
            disabled={transitioning}
            onClick={() => setConfirmAction('close')}
            className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
          >
            Close exam
          </button>
        )}

        {exam.status === 'closed' && (
          <p className="text-sm text-slate-600">
            This exam is closed and archived. No further edits or assignments are permitted.
          </p>
        )}

        {confirmAction && (
          <div
            role="region"
            aria-label="Confirm lifecycle action"
            className="rounded-lg border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-amber-950">
              {confirmAction === 'publish' &&
                'Publish this exam? Questions, answer keys, and settings will lock immediately.'}
              {confirmAction === 'close' &&
                'Close this exam? Students will no longer be able to access it as an active exam.'}
              {confirmAction === 'delete' &&
                'Permanently delete this draft exam and all its questions?'}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={transitioning}
                onClick={() => setConfirmAction(null)}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={transitioning}
                onClick={() => void handleConfirmAction()}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {transitioning ? 'Working…' : 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
