import { useState, type FormEvent } from 'react';
import { signUpWithEmail } from '../../services/authService';
import {
  normalizeAuthError,
  validateAuthCredentials,
  validateDisplayName,
} from '../../utils/authValidation';

export function SignupForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nameCheck = validateDisplayName(name);
    if (!nameCheck.ok) {
      setError(nameCheck.message);
      return;
    }

    const credCheck = validateAuthCredentials(email, password);
    if (!credCheck.ok) {
      setError(credCheck.message);
      return;
    }

    setSubmitting(true);
    try {
      await signUpWithEmail({
        name: nameCheck.value,
        email: credCheck.email,
        password: credCheck.password,
      });
    } catch (err) {
      setError(normalizeAuthError(err, 'Could not create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div>
        <label htmlFor="signup-name" className="block text-sm font-medium text-slate-700">
          Full name
        </label>
        <input
          id="signup-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={submitting}
          placeholder="Jordan Patel"
          className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100"
        />
      </div>

      <div>
        <label htmlFor="signup-email" className="block text-sm font-medium text-slate-700">
          Email address
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={submitting}
          placeholder="you@institution.edu"
          className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100"
        />
      </div>

      <div>
        <label htmlFor="signup-password" className="block text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={submitting}
          placeholder="At least 8 characters"
          className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100"
        />
        <p className="mt-1.5 text-xs text-slate-500">
          New accounts start as Student after email verification. Admins assign Teacher or Admin roles.
        </p>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-60 transition-colors"
      >
        {submitting ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}
