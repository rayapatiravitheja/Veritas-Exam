import { useState } from 'react';
import { useAuth } from './AuthContext';
import { resendVerificationEmail } from '../../services/authService';
import { normalizeAuthError } from '../../utils/authValidation';

export function VerifyEmailView() {
  const { user, refreshAuth, signOut } = useAuth();
  const [busy, setBusy] = useState<'resend' | 'check' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    if (!user) return;
    setError(null);
    setMessage(null);
    setBusy('resend');
    try {
      await resendVerificationEmail(user);
      setMessage('A new verification email has been sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not resend verification email.'));
    } finally {
      setBusy(null);
    }
  }

  async function handleCheckVerified() {
    setError(null);
    setMessage(null);
    setBusy('check');
    try {
      await refreshAuth(true);
      setMessage('Your email is still unverified. Click the link in your email, then try again.');
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not refresh your verification status.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <main className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Veritas Exam
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Verify your email
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We sent a verification link to{' '}
          <span className="font-medium text-slate-900">{user?.email ?? 'your email address'}</span>.
          Verify your address before accessing your account.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {message && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
          >
            {message}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleCheckVerified()}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-60 transition-colors"
          >
            {busy === 'check' ? 'Checking status…' : "I've verified my email"}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleResend()}
            className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60 transition-colors"
          >
            {busy === 'resend' ? 'Sending email…' : 'Resend verification email'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void signOut()}
            className="w-full rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-400 transition-colors"
          >
            Sign out
          </button>
        </div>
      </main>
    </div>
  );
}
