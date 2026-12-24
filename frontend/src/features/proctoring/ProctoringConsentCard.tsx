import { useState } from 'react';
import type { StudentAccommodation } from '../../types/exam';

interface ProctoringConsentCardProps {
  examTitle: string;
  busy: boolean;
  error: string | null;
  accommodation?: StudentAccommodation | null;
  onAccept: (options: { enableCamera: boolean; enableMic: boolean }) => Promise<void>;
}

export function ProctoringConsentCard({
  examTitle,
  busy,
  error,
  accommodation,
  onAccept,
}: ProctoringConsentCardProps) {
  const waiveCamera = accommodation?.waiveCamera === true;
  const waiveMicrophone = accommodation?.waiveMicrophone === true;
  const waiveFullscreen = accommodation?.waiveFullscreen === true;

  const [agreed, setAgreed] = useState(false);
  const [enableCamera, setEnableCamera] = useState(!waiveCamera);
  const [enableMic, setEnableMic] = useState(!waiveMicrophone);

  const handleContinue = () => {
    if (!agreed || busy) return;
    void onAccept({
      enableCamera: waiveCamera ? false : enableCamera,
      enableMic: waiveMicrophone ? false : enableMic,
    });
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl space-y-5">
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Monitoring notice &amp; consent
        </p>
        <h2 className="text-xl font-semibold text-slate-900">
          Before starting {examTitle}
        </h2>
        <p className="text-sm text-slate-600">
          Veritas Exam flags events locally in your browser so your teacher can review them manually.
          No automated decisions or automated face matching are used.
        </p>
      </div>

      {(waiveCamera || waiveMicrophone || waiveFullscreen) && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 space-y-1">
          <p className="font-medium">Approved accommodations active for this exam</p>
          <p>
            {[
              waiveCamera ? 'Camera waived' : null,
              waiveMicrophone ? 'Microphone waived' : null,
              waiveFullscreen ? 'Fullscreen flagging waived' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-sm text-slate-700">
        <p className="font-medium text-slate-900">What may be flagged during this attempt</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            {waiveFullscreen
              ? 'Switching browser tabs or losing window focus (fullscreen flagging is waived).'
              : 'Switching browser tabs, losing window focus, or exiting fullscreen.'}
          </li>
          <li>Copy and paste attempts inside the exam page.</li>
          {(!waiveCamera || !waiveMicrophone) && (
            <li>Camera or microphone disconnection and sustained microphone audio spikes.</li>
          )}
          {!waiveCamera && (
            <li>Optional periodic or event-triggered webcam snapshots (auto-deleted after 30 days).</li>
          )}
        </ul>
      </div>

      <div className="space-y-3">
        <label
          className={`flex items-start gap-3 text-sm ${
            waiveCamera ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 cursor-pointer'
          }`}
        >
          <input
            type="checkbox"
            disabled={waiveCamera}
            checked={waiveCamera ? false : enableCamera}
            onChange={(e) => setEnableCamera(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500 disabled:opacity-50"
          />
          <span>
            {waiveCamera
              ? 'Camera access waived by your teacher for this exam.'
              : 'Allow camera access for availability checks and flagged-event snapshots'}
          </span>
        </label>
        <label
          className={`flex items-start gap-3 text-sm ${
            waiveMicrophone ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 cursor-pointer'
          }`}
        >
          <input
            type="checkbox"
            disabled={waiveMicrophone}
            checked={waiveMicrophone ? false : enableMic}
            onChange={(e) => setEnableMic(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500 disabled:opacity-50"
          />
          <span>
            {waiveMicrophone
              ? 'Microphone access waived by your teacher for this exam.'
              : 'Allow microphone access for local audio-spike flagging (audio is never recorded)'}
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-800 cursor-pointer">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
          />
          <span>
            I understand that flagged events and any captured snapshots are reviewed manually by my
            teacher under the exam retention policy.
          </span>
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          disabled={!agreed || busy}
          onClick={handleContinue}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {busy ? 'Starting monitoring…' : 'Agree & begin exam'}
        </button>
      </div>
    </section>
  );
}
