import { useCallback, useEffect, useState } from 'react';
import {
  getIdPhotoDownloadUrl,
  listExamVerificationsForTeacher,
  reviewIdentityVerificationCall,
} from '../../services/verificationService';
import type { VerificationRecord, VerificationStatus } from '../../types/verification';
import { normalizeAuthError } from '../../utils/authValidation';
import {
  formatVerificationStatus,
  validateReviewDecision,
} from '../../utils/verificationValidation';
import { useAuth } from '../auth/AuthContext';

interface VerificationReviewPanelProps {
  examId: string;
}

interface PhotoPair {
  selfieUrl: string;
  idUrl: string;
}

function statusClasses(status: VerificationStatus): string {
  switch (status) {
    case 'approved':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'rejected':
      return 'bg-amber-50 text-amber-900 border-amber-200';
    case 'pending':
      return 'bg-slate-100 text-slate-800 border-slate-300';
  }
}

export function VerificationReviewPanel({ examId }: VerificationReviewPanelProps) {
  const { user } = useAuth();
  const [records, setRecords] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [photoUrls, setPhotoUrls] = useState<Record<string, PhotoPair>>({});
  const [loadingPhotosId, setLoadingPhotosId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const list = await listExamVerificationsForTeacher(examId, user.uid);
      setRecords(list);
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load identity verification submissions.'));
    } finally {
      setLoading(false);
    }
  }, [examId, user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleLoadPhotos(rec: VerificationRecord) {
    setLoadingPhotosId(rec.verificationId);
    setError(null);
    try {
      const [selfieUrl, idUrl] = await Promise.all([
        getIdPhotoDownloadUrl(rec.selfiePath),
        getIdPhotoDownloadUrl(rec.idCardPath),
      ]);
      setPhotoUrls((prev) => ({ ...prev, [rec.verificationId]: { selfieUrl, idUrl } }));
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not load identity photos.'));
    } finally {
      setLoadingPhotosId(null);
    }
  }

  async function handleDecision(rec: VerificationRecord, decision: 'approved' | 'rejected') {
    setError(null);
    setSuccess(null);
    const check = validateReviewDecision({
      decision,
      reviewNote: notes[rec.verificationId] ?? '',
    });
    if (!check.ok) {
      setError(check.message);
      return;
    }

    setSubmittingId(rec.verificationId);
    try {
      await reviewIdentityVerificationCall({
        verificationId: rec.verificationId,
        decision,
        reviewNote: check.note,
      });
      await load();
      setSuccess(
        `${rec.studentName || rec.studentEmail} marked as ${formatVerificationStatus(decision)}.`
      );
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not save review decision.'));
    } finally {
      setSubmittingId(null);
    }
  }

  const pendingCount = records.filter((r) => r.status === 'pending').length;
  const approvedCount = records.filter((r) => r.status === 'approved').length;
  const rejectedCount = records.filter((r) => r.status === 'rejected').length;
  const query = search.trim().toLowerCase();
  const visibleRecords = records.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (query) {
      const hay = `${r.studentName} ${r.studentEmail} ${r.reviewNote}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Pending review
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Approved</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{approvedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Needs resubmit
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{rejectedCount}</p>
        </div>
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

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Manual identity review ({visibleRecords.length}
              {visibleRecords.length !== records.length ? ` of ${records.length}` : ''})
            </h2>
            <p className="text-sm text-slate-600">
              Compare selfie and ID card manually. No automated face matching is used.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="verify-search" className="sr-only">
              Search submissions by student or note
            </label>
            <input
              id="verify-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student or note…"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <label htmlFor="verify-status-filter" className="sr-only">
              Filter by verification status
            </label>
            <select
              id="verify-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationStatus)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Needs resubmit</option>
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void load()}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-600">Loading submissions…</p>
        ) : records.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">
            No students have submitted identity photos yet.
          </p>
        ) : visibleRecords.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">
            No identity submissions match the current filters.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {visibleRecords.map((rec) => {
              const pair = photoUrls[rec.verificationId];
              return (
                <li key={rec.verificationId} className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {rec.studentName || 'Student'}
                      </p>
                      <p className="text-xs text-slate-500">{rec.studentEmail}</p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${statusClasses(
                        rec.status
                      )}`}
                    >
                      {formatVerificationStatus(rec.status)}
                    </span>
                  </div>

                  {rec.photosPurged || !rec.selfiePath || !rec.idCardPath ? (
                    <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      Identity photos have been purged
                      {rec.photosPurgedAt
                        ? ` on ${rec.photosPurgedAt.toLocaleDateString(undefined, { dateStyle: 'medium' })}`
                        : ''}{' '}
                      under the retention policy.
                    </p>
                  ) : pair ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <figure>
                          <figcaption className="text-xs font-medium text-slate-600 mb-1.5">
                            Selfie
                          </figcaption>
                          <img
                            src={pair.selfieUrl}
                            alt={`Selfie submitted by ${rec.studentName || rec.studentEmail}`}
                            className="h-52 w-full object-cover rounded-lg border border-slate-200 bg-slate-50"
                          />
                        </figure>
                        <figure>
                          <figcaption className="text-xs font-medium text-slate-600 mb-1.5">
                            ID card
                          </figcaption>
                          <img
                            src={pair.idUrl}
                            alt={`ID card submitted by ${rec.studentName || rec.studentEmail}`}
                            className="h-52 w-full object-cover rounded-lg border border-slate-200 bg-slate-50"
                          />
                        </figure>
                      </div>
                      {rec.expiresAt && (
                        <p className="text-xs text-slate-500">
                          Scheduled for automatic deletion after{' '}
                          {rec.expiresAt.toLocaleDateString(undefined, { dateStyle: 'medium' })}.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={loadingPhotosId === rec.verificationId}
                        onClick={() => void handleLoadPhotos(rec)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        {loadingPhotosId === rec.verificationId
                          ? 'Loading photos…'
                          : 'Load photos for inspection'}
                      </button>
                      {rec.expiresAt && (
                        <span className="text-xs text-slate-500">
                          Retained until{' '}
                          {rec.expiresAt.toLocaleDateString(undefined, { dateStyle: 'medium' })}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <div className="flex-1">
                      <label
                        htmlFor={`note-${rec.verificationId}`}
                        className="block text-xs font-medium text-slate-700"
                      >
                        Review note (required when rejecting)
                      </label>
                      <input
                        id={`note-${rec.verificationId}`}
                        type="text"
                        maxLength={500}
                        placeholder={rec.reviewNote || 'Optional note for student'}
                        value={notes[rec.verificationId] ?? ''}
                        onChange={(e) =>
                          setNotes((prev) => ({
                            ...prev,
                            [rec.verificationId]: e.target.value,
                          }))
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={submittingId === rec.verificationId}
                        onClick={() => void handleDecision(rec, 'approved')}
                        className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={submittingId === rec.verificationId}
                        onClick={() => void handleDecision(rec, 'rejected')}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
