import { useState, type FormEvent } from 'react';
import {
  assignStudentsToExamCall,
  removeStudentAssignmentCall,
  setStudentAccommodationCall,
} from '../../services/examService';
import type {
  AssignStudentsResult,
  ExamAssignment,
  ExamStatus,
  StudentAccommodation,
} from '../../types/exam';
import { normalizeAuthError } from '../../utils/authValidation';
import { formatAccommodationLabels, parseStudentEmailList } from '../../utils/examValidation';

interface AssignmentsPanelProps {
  examId: string;
  examStatus: ExamStatus;
  assignments: ExamAssignment[];
  accommodations: StudentAccommodation[];
  onChanged: () => Promise<void>;
}

interface AccommodationDraft {
  waiveCamera: boolean;
  waiveMicrophone: boolean;
  waiveFullscreen: boolean;
  inPersonId: boolean;
}

export function AssignmentsPanel({
  examId,
  examStatus,
  assignments,
  accommodations,
  onChanged,
}: AssignmentsPanelProps) {
  const [emailInput, setEmailInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [removingUid, setRemovingUid] = useState<string | null>(null);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [draft, setDraft] = useState<AccommodationDraft>({
    waiveCamera: false,
    waiveMicrophone: false,
    waiveFullscreen: false,
    inPersonId: false,
  });
  const [savingAccommodation, setSavingAccommodation] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [result, setResult] = useState<AssignStudentsResult | null>(null);
  const [rosterSearch, setRosterSearch] = useState('');

  const closed = examStatus === 'closed';
  const accommodationByUid = new Map<string, StudentAccommodation>();
  for (const acc of accommodations) {
    accommodationByUid.set(acc.studentUid, acc);
  }
  const rosterQuery = rosterSearch.trim().toLowerCase();
  const visibleAssignments = rosterQuery
    ? assignments.filter((item) =>
        `${item.name} ${item.email} ${item.studentUid}`.toLowerCase().includes(rosterQuery)
      )
    : assignments;

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setResult(null);

    const parsed = parseStudentEmailList(emailInput);
    if (parsed.invalid.length > 0) {
      setError(`Invalid email address(es): ${parsed.invalid.slice(0, 5).join(', ')}`);
      return;
    }
    if (parsed.emails.length === 0) {
      setError('Enter at least one student email address.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await assignStudentsToExamCall(examId, parsed.emails);
      setResult(response);
      if (response.assigned.length > 0) {
        setEmailInput('');
        await onChanged();
      }
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not assign students.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemove(studentUid: string) {
    setRemovingUid(studentUid);
    setError(null);
    setSuccess(null);
    try {
      await removeStudentAssignmentCall(examId, studentUid);
      if (editingUid === studentUid) setEditingUid(null);
      await onChanged();
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not remove student.'));
    } finally {
      setRemovingUid(null);
    }
  }

  function openAccommodations(studentUid: string) {
    setError(null);
    setSuccess(null);
    if (editingUid === studentUid) {
      setEditingUid(null);
      return;
    }
    const existing = accommodationByUid.get(studentUid);
    setDraft({
      waiveCamera: existing?.waiveCamera ?? false,
      waiveMicrophone: existing?.waiveMicrophone ?? false,
      waiveFullscreen: existing?.waiveFullscreen ?? false,
      inPersonId: existing?.inPersonId ?? false,
    });
    setEditingUid(studentUid);
  }

  async function handleSaveAccommodation(studentUid: string) {
    setSavingAccommodation(true);
    setError(null);
    setSuccess(null);
    try {
      await setStudentAccommodationCall({
        examId,
        studentUid,
        ...draft,
      });
      await onChanged();
      setEditingUid(null);
      setSuccess('Accommodations updated.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not save accommodations.'));
    } finally {
      setSavingAccommodation(false);
    }
  }

  return (
    <div className="space-y-6">
      {!closed && (
        <form
          onSubmit={(e) => void handleAssign(e)}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          noValidate
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Assign students</h2>
            <p className="text-sm text-slate-600">
              Enter verified student email addresses separated by commas, spaces, or new lines.
            </p>
          </div>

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

          {result && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 space-y-1"
            >
              <p>
                Assigned <span className="font-medium">{result.assigned.length}</span> student
                {result.assigned.length === 1 ? '' : 's'}.
              </p>
              {result.skipped.length > 0 && (
                <ul className="text-xs text-amber-800 space-y-0.5">
                  {result.skipped.map((item) => (
                    <li key={item.email}>
                      Skipped {item.email}: {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div>
            <label htmlFor="assign-emails" className="block text-sm font-medium text-slate-700">
              Student emails
            </label>
            <textarea
              id="assign-emails"
              rows={3}
              value={emailInput}
              disabled={submitting}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={'student1@institution.edu\nstudent2@institution.edu'}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Assigning…' : 'Assign students'}
            </button>
          </div>
        </form>
      )}

      {closed && error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Assigned roster ({visibleAssignments.length}
              {visibleAssignments.length !== assignments.length ? ` of ${assignments.length}` : ''})
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Configure individual monitoring waivers or in-person ID verification when needed.
            </p>
          </div>
          {assignments.length > 0 && (
            <div>
              <label htmlFor="roster-search" className="sr-only">
                Search assigned students
              </label>
              <input
                id="roster-search"
                type="search"
                value={rosterSearch}
                onChange={(e) => setRosterSearch(e.target.value)}
                placeholder="Search roster…"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          )}
        </div>
        {assignments.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No students assigned yet.</p>
        ) : visibleAssignments.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No assigned students match your search.</p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {visibleAssignments.map((item) => {
              const acc = accommodationByUid.get(item.studentUid);
              const labels = formatAccommodationLabels(acc);
              const isEditing = editingUid === item.studentUid;

              return (
                <li key={item.studentUid} className="px-6 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.name || 'Student'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{item.email}</p>
                      {labels.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {labels.map((label) => (
                            <span
                              key={label}
                              className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!closed && (
                        <>
                          <button
                            type="button"
                            onClick={() => openAccommodations(item.studentUid)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {isEditing ? 'Close' : 'Accommodations'}
                          </button>
                          <button
                            type="button"
                            disabled={removingUid === item.studentUid}
                            onClick={() => void handleRemove(item.studentUid)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          >
                            {removingUid === item.studentUid ? 'Removing…' : 'Remove'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isEditing && !closed && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <p className="text-xs font-medium text-slate-700">
                        Monitoring accommodations for {item.name || item.email}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-slate-700">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.waiveCamera}
                            disabled={savingAccommodation}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, waiveCamera: e.target.checked }))
                            }
                            className="h-4 w-4 accent-slate-900"
                          />
                          <span>Waive camera requirement</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.waiveMicrophone}
                            disabled={savingAccommodation}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, waiveMicrophone: e.target.checked }))
                            }
                            className="h-4 w-4 accent-slate-900"
                          />
                          <span>Waive microphone requirement</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.waiveFullscreen}
                            disabled={savingAccommodation}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, waiveFullscreen: e.target.checked }))
                            }
                            className="h-4 w-4 accent-slate-900"
                          />
                          <span>Waive fullscreen flagging</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.inPersonId}
                            disabled={savingAccommodation}
                            onChange={(e) =>
                              setDraft((prev) => ({ ...prev, inPersonId: e.target.checked }))
                            }
                            className="h-4 w-4 accent-slate-900"
                          />
                          <span>Allow in-person ID check</span>
                        </label>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          disabled={savingAccommodation}
                          onClick={() => setEditingUid(null)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingAccommodation}
                          onClick={() => void handleSaveAccommodation(item.studentUid)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                        >
                          {savingAccommodation ? 'Saving…' : 'Save accommodations'}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
