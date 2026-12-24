import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getStudentAccommodationForExam } from '../../services/examService';
import {
  getStudentVerificationForExam,
  uploadAndSubmitIdentityVerification,
} from '../../services/verificationService';
import type { StudentAccommodation } from '../../types/exam';
import type { VerificationRecord } from '../../types/verification';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  formatVerificationStatus,
  validateIdPhotoFile,
} from '../../utils/verificationValidation';
import { useAuth } from '../auth/AuthContext';

interface IdentityCheckPanelProps {
  examId: string;
}

export function IdentityCheckPanel({ examId }: IdentityCheckPanelProps) {
  const { user } = useAuth();
  const [record, setRecord] = useState<VerificationRecord | null>(null);
  const [accommodation, setAccommodation] = useState<StudentAccommodation | null>(null);
  const [loading, setLoading] = useState(true);

  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [idCardPreview, setIdCardPreview] = useState<string | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadRecord = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const [existing, acc] = await Promise.all([
        getStudentVerificationForExam(examId, user.uid),
        getStudentAccommodationForExam(examId, user.uid).catch(() => null),
      ]);
      setRecord(existing);
      setAccommodation(acc);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load your verification status.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void loadRecord();
  }, [loadRecord]);

  useEffect(() => {
    if (!selfieFile) {
      setSelfiePreview(null);
      return;
    }
    const url = URL.createObjectURL(selfieFile);
    setSelfiePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selfieFile]);

  useEffect(() => {
    if (!idCardFile) {
      setIdCardPreview(null);
      return;
    }
    const url = URL.createObjectURL(idCardFile);
    setIdCardPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [idCardFile]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setError(null);
    setSuccess(null);

    const selfieCheck = validateIdPhotoFile(selfieFile);
    if (!selfieCheck.ok) {
      setError(`Selfie photo: ${selfieCheck.message}`);
      return;
    }
    const idCheck = validateIdPhotoFile(idCardFile);
    if (!idCheck.ok) {
      setError(`ID card photo: ${idCheck.message}`);
      return;
    }
    if (!consentAccepted) {
      setError('Confirm your consent before submitting identity photos.');
      return;
    }
    if (!selfieFile || !idCardFile) return;

    setSubmitting(true);
    try {
      await uploadAndSubmitIdentityVerification({
        examId,
        studentUid: user.uid,
        selfieFile,
        selfieExt: selfieCheck.ext,
        idCardFile,
        idCardExt: idCheck.ext,
        consentAccepted: true,
      });
      setSelfieFile(null);
      setIdCardFile(null);
      setConsentAccepted(false);
      await loadRecord();
      setSuccess('Identity photos submitted for manual teacher review.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not submit identity verification.'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-600 py-8">Loading identity check status…</p>;
  }

  const canSubmit = !record || record.status === 'rejected';

  return (
    <div className="space-y-6 max-w-2xl">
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

      {accommodation?.inPersonId && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Your teacher has approved <span className="font-medium">in-person ID verification</span>{' '}
          for this exam. Online photo upload is optional unless your teacher asks for it.
        </div>
      )}

      {record && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">Current status</h2>
            <span
              className={`inline-flex items-center rounded border px-2.5 py-0.5 text-xs font-medium ${
                record.status === 'approved'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : record.status === 'rejected'
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {formatVerificationStatus(record.status)}
            </span>
          </div>
          <p className="text-sm text-slate-600">
            {record.status === 'approved' &&
              'Your teacher has verified your identity for this exam.'}
            {record.status === 'pending' &&
              'Your photos were submitted and are waiting for manual teacher review.'}
            {record.status === 'rejected' &&
              'Your teacher requested a clearer submission. Please upload new photos below.'}
          </p>
          {record.reviewNote && (
            <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              <span className="font-medium">Teacher note: </span>
              {record.reviewNote}
            </p>
          )}
        </section>
      )}

      {canSubmit && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          noValidate
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Submit identity check</h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload a clear selfie and a photo of your student or government ID. Your teacher
              reviews them manually — no automated face matching is used.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="selfie-upload" className="block text-sm font-medium text-slate-700">
                Live selfie (JPEG/PNG, max 5 MB)
              </label>
              <input
                id="selfie-upload"
                type="file"
                accept="image/jpeg,image/png"
                disabled={submitting}
                onChange={(e) => setSelfieFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
              />
              {selfiePreview && (
                <img
                  src={selfiePreview}
                  alt="Selfie preview"
                  className="mt-2 h-40 w-full object-cover rounded-lg border border-slate-200"
                />
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="id-upload" className="block text-sm font-medium text-slate-700">
                ID card photo (JPEG/PNG, max 5 MB)
              </label>
              <input
                id="id-upload"
                type="file"
                accept="image/jpeg,image/png"
                disabled={submitting}
                onChange={(e) => setIdCardFile(e.target.files?.[0] ?? null)}
                className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-50"
              />
              {idCardPreview && (
                <img
                  src={idCardPreview}
                  alt="ID card preview"
                  className="mt-2 h-40 w-full object-cover rounded-lg border border-slate-200"
                />
              )}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={consentAccepted}
              disabled={submitting}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-slate-900 shrink-0"
            />
            <span>
              I consent to storing these photos securely for manual identity verification by my
              teacher and institution administrators. No automated face matching is performed.
            </span>
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Uploading…' : 'Submit for review'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
