import { useState, type FormEvent } from 'react';
import {
  correctExamQuestionCall,
  deleteQuestionCall,
  saveQuestionCall,
} from '../../services/examService';
import type {
  ExamQuestionWithKey,
  McqOption,
  QuestionCorrectionLog,
  QuestionType,
} from '../../types/exam';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  formatQuestionType,
  validateCorrectionReason,
  validateQuestionForm,
} from '../../utils/examValidation';

interface QuestionEditorProps {
  examId: string;
  editable: boolean;
  questions: ExamQuestionWithKey[];
  correctionLogs: QuestionCorrectionLog[];
  onChanged: () => Promise<void>;
}

function defaultOptions(): McqOption[] {
  return [
    { id: 'opt_a', text: '' },
    { id: 'opt_b', text: '' },
    { id: 'opt_c', text: '' },
    { id: 'opt_d', text: '' },
  ];
}

function nextOptionId(existing: readonly McqOption[]): string {
  for (let i = 0; i < 26; i += 1) {
    const candidate = `opt_${String.fromCharCode(97 + i)}`;
    if (!existing.some((opt) => opt.id === candidate)) return candidate;
  }
  return `opt_${Date.now()}`;
}

export function QuestionEditor({
  examId,
  editable,
  questions,
  correctionLogs,
  onChanged,
}: QuestionEditorProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [correctionMode, setCorrectionMode] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const [type, setType] = useState<QuestionType>('mcq');
  const [prompt, setPrompt] = useState('');
  const [options, setOptions] = useState<McqOption[]>(defaultOptions);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>('opt_a');
  const [points, setPoints] = useState('1');
  const [rubricNotes, setRubricNotes] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function openNew() {
    setError(null);
    setSuccess(null);
    setEditingId(null);
    setCorrectionMode(false);
    setType('mcq');
    setPrompt('');
    const opts = defaultOptions();
    setOptions(opts);
    setCorrectOptionId(opts[0]?.id ?? null);
    setPoints('1');
    setRubricNotes('');
    setCorrectionReason('');
    setFormOpen(true);
  }

  function openEdit(q: ExamQuestionWithKey, asCorrection = false) {
    setError(null);
    setSuccess(null);
    setEditingId(q.id);
    setCorrectionMode(asCorrection);
    setType(q.type);
    setPrompt(q.prompt);
    const opts = q.options.length > 0 ? q.options : defaultOptions();
    setOptions(opts);
    setCorrectOptionId(q.correctOptionId ?? (q.type === 'mcq' ? (opts[0]?.id ?? null) : null));
    setPoints(String(q.points));
    setRubricNotes(q.rubricNotes);
    setCorrectionReason('');
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setCorrectionMode(false);
    setCorrectionReason('');
    setError(null);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const check = validateQuestionForm({
      type,
      prompt,
      options,
      correctOptionId,
      points,
      rubricNotes,
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    if (correctionMode && editingId) {
      const reasonCheck = validateCorrectionReason(correctionReason);
      if (!reasonCheck.ok) {
        setError(reasonCheck.message);
        return;
      }

      setSaving(true);
      try {
        const result = await correctExamQuestionCall({
          examId,
          questionId: editingId,
          reason: reasonCheck.reason,
          ...check.data,
        });
        await onChanged();
        setFormOpen(false);
        setEditingId(null);
        setCorrectionMode(false);
        setCorrectionReason('');
        setSuccess(
          result.regradedAttempts > 0
            ? `Correction logged and ${result.regradedAttempts} finalized attempt${
                result.regradedAttempts === 1 ? '' : 's'
              } re-graded.`
            : 'Correction logged.'
        );
      } catch (err) {
        setError(normalizeAuthError(err, 'Could not record question correction.'));
      } finally {
        setSaving(false);
      }
      return;
    }

    setSaving(true);
    try {
      await saveQuestionCall({
        examId,
        ...(editingId ? { questionId: editingId } : {}),
        ...check.data,
      });
      await onChanged();
      setFormOpen(false);
      setEditingId(null);
      setSuccess(editingId ? 'Question updated.' : 'Question added.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not save question.'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(questionId: string) {
    setDeletingId(questionId);
    setError(null);
    setSuccess(null);
    try {
      await deleteQuestionCall(examId, questionId);
      setConfirmDeleteId(null);
      await onChanged();
      setSuccess('Question deleted.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not delete question.'));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Questions ({questions.length})
          </h2>
          <p className="text-sm text-slate-600">
            Answer keys and grading rubrics are stored separately and never exposed to students.
          </p>
        </div>
        {editable && !formOpen && (
          <button
            type="button"
            onClick={openNew}
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 shrink-0"
          >
            Add question
          </button>
        )}
      </div>

      {!editable && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          Questions are locked for normal editing after publishing. Use <span className="font-medium">Correct question</span> to record an audited correction with a written reason; finalized MCQ attempts are re-graded automatically.
        </div>
      )}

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

      {(editable || correctionMode) && formOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          noValidate
        >
          <h3 className="text-sm font-semibold text-slate-900">
            {correctionMode
              ? 'Log post-start question correction'
              : editingId
              ? 'Edit question'
              : 'New question'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="q-type" className="block text-sm font-medium text-slate-700">
                Question type
              </label>
              <select
                id="q-type"
                value={type}
                disabled={saving || correctionMode}
                onChange={(e) => {
                  const next = e.target.value as QuestionType;
                  setType(next);
                  if (next === 'mcq' && !correctOptionId) {
                    setCorrectOptionId(options[0]?.id ?? null);
                  }
                }}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-600 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                <option value="mcq">Multiple choice</option>
                <option value="short_answer">Short answer</option>
                <option value="essay">Essay</option>
              </select>
            </div>
            <div>
              <label htmlFor="q-points" className="block text-sm font-medium text-slate-700">
                Points
              </label>
              <input
                id="q-points"
                type="number"
                min={0.5}
                max={1000}
                step={0.5}
                value={points}
                disabled={saving}
                onChange={(e) => setPoints(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="q-prompt" className="block text-sm font-medium text-slate-700">
              Question prompt
            </label>
            <textarea
              id="q-prompt"
              rows={3}
              maxLength={4000}
              value={prompt}
              disabled={saving}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Write the question clearly for students."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          {type === 'mcq' && (
            <fieldset className="space-y-2.5">
              <legend className="text-sm font-medium text-slate-700">
                Choices (select the correct answer)
              </legend>
              {options.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2.5">
                  <input
                    type="radio"
                    name="correct-option"
                    id={`correct-${opt.id}`}
                    checked={correctOptionId === opt.id}
                    onChange={() => setCorrectOptionId(opt.id)}
                    aria-label={`Mark choice ${idx + 1} as correct`}
                    className="h-4 w-4 accent-slate-900"
                  />
                  <label htmlFor={`text-${opt.id}`} className="sr-only">
                    Choice {idx + 1} text
                  </label>
                  <input
                    id={`text-${opt.id}`}
                    type="text"
                    maxLength={500}
                    value={opt.text}
                    disabled={saving}
                    placeholder={`Choice ${idx + 1}`}
                    onChange={(e) =>
                      setOptions((prev) =>
                        prev.map((item) =>
                          item.id === opt.id ? { ...item, text: e.target.value } : item
                        )
                      )
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                  />
                  <button
                    type="button"
                    disabled={saving || options.length <= 2}
                    onClick={() => {
                      const next = options.filter((item) => item.id !== opt.id);
                      setOptions(next);
                      if (correctOptionId === opt.id) {
                        setCorrectOptionId(next[0]?.id ?? null);
                      }
                    }}
                    className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    aria-label={`Remove choice ${idx + 1}`}
                  >
                    Remove
                  </button>
                </div>
              ))}
              {options.length < 10 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    setOptions((prev) => [...prev, { id: nextOptionId(prev), text: '' }])
                  }
                  className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                >
                  Add another choice
                </button>
              )}
            </fieldset>
          )}

          <div>
            <label htmlFor="q-rubric" className="block text-sm font-medium text-slate-700">
              Private rubric / grading notes (optional)
            </label>
            <textarea
              id="q-rubric"
              rows={2}
              maxLength={4000}
              value={rubricNotes}
              disabled={saving}
              onChange={(e) => setRubricNotes(e.target.value)}
              placeholder="Visible only to you and admins."
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          {correctionMode && (
            <div>
              <label htmlFor="q-correction-reason" className="block text-sm font-medium text-slate-700">
                Reason for correction (required, 10–1,000 characters)
              </label>
              <textarea
                id="q-correction-reason"
                rows={2}
                maxLength={1000}
                value={correctionReason}
                disabled={saving}
                onChange={(e) => setCorrectionReason(e.target.value)}
                placeholder="Explain why this question or answer key is being corrected."
                className="mt-1.5 block w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={closeForm}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving
                ? 'Saving…'
                : correctionMode
                ? 'Apply correction'
                : editingId
                ? 'Save changes'
                : 'Save question'}
            </button>
          </div>
        </form>
      )}

      {questions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-900">No questions added yet</p>
          <p className="mt-1 text-sm text-slate-600">
            Add at least one question before publishing this exam.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {questions.map((q, index) => (
            <li
              key={q.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">
                    Question {index + 1} · {formatQuestionType(q.type)} · {q.points} pt
                    {q.points === 1 ? '' : 's'}
                  </p>
                  <p className="mt-1 text-sm text-slate-900 whitespace-pre-wrap">{q.prompt}</p>
                </div>
                {editable ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(q, false)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    {confirmDeleteId === q.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === q.id}
                          onClick={() => void handleDelete(q.id)}
                          className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {deletingId === q.id ? 'Deleting…' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === q.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(q.id)}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => openEdit(q, true)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 shrink-0"
                  >
                    Correct question
                  </button>
                )}
              </div>

              {q.type === 'mcq' && q.options.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {q.options.map((opt) => {
                    const isCorrect = opt.id === q.correctOptionId;
                    return (
                      <li
                        key={opt.id}
                        className={`rounded-md px-3 py-1.5 border ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        {opt.text}
                        {isCorrect && <span className="ml-2 text-xs font-normal">(Correct answer)</span>}
                      </li>
                    );
                  })}
                </ul>
              )}

              {q.rubricNotes && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                  <span className="font-medium text-slate-700">Rubric: </span>
                  {q.rubricNotes}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      {(!editable || correctionLogs.length > 0) && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Correction history ({correctionLogs.length})
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Immutable audit log of post-start corrections to questions or answer keys.
            </p>
          </div>
          {correctionLogs.length === 0 ? (
            <p className="px-6 py-6 text-sm text-slate-600">
              No post-start corrections have been recorded.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-6 py-3">Time</th>
                    <th scope="col" className="px-4 py-3">Question</th>
                    <th scope="col" className="px-4 py-3">Reason</th>
                    <th scope="col" className="px-6 py-3">Re-graded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {correctionLogs.map((log) => {
                    const qIndex = questions.findIndex((item) => item.id === log.qid);
                    const qLabel = qIndex >= 0 ? `Question ${qIndex + 1}` : log.qid;
                    return (
                      <tr key={log.id}>
                        <td className="px-6 py-3 whitespace-nowrap text-slate-600">
                          {log.at
                            ? log.at.toLocaleString(undefined, {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            : 'Pending'}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                          {qLabel}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{log.reason}</td>
                        <td className="px-6 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {log.regradedAttempts} attempt{log.regradedAttempts === 1 ? '' : 's'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
