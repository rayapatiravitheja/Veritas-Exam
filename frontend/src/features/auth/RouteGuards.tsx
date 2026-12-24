import { useState, type FormEvent, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import type { UserRole } from '../../types/auth';
import {
  canAccessRoleRoute,
  getHomePathForRole,
  validateDisplayName,
} from '../../utils/authValidation';

function FullPageLoading({ message = 'Checking your session…' }: { message?: string }) {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="text-center" role="status" aria-live="polite">
        <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
        <p className="mt-3 text-sm text-slate-600">{message}</p>
      </div>
    </div>
  );
}

function CompleteProfileGate() {
  const { user, error, initializingProfile, completeProfile, signOut } = useAuth();
  const [name, setName] = useState(user?.displayName ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);
    const result = validateDisplayName(name);
    if (!result.ok) {
      setValidationError(result.message);
      return;
    }
    try {
      await completeProfile(result.value);
    } catch {
      // Error surfaced via AuthContext.
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <main className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Finish account setup
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Your email is verified. Confirm your full name to initialize your Veritas Exam profile.
        </p>

        {(validationError || error) && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {validationError ?? error}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="complete-profile-name" className="block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="complete-profile-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={initializingProfile}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 disabled:bg-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={initializingProfile}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 disabled:opacity-60"
          >
            {initializingProfile ? 'Setting up profile…' : 'Complete setup'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          Sign out
        </button>
      </main>
    </div>
  );
}

export function RequireGuest({ children }: { children: ReactNode }) {
  const { gateState, role, initializingProfile } = useAuth();

  if (gateState === 'loading' || initializingProfile) {
    return <FullPageLoading />;
  }
  if (gateState === 'unverified') {
    return <Navigate to="/verify-email" replace />;
  }
  if (gateState === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }
  if (gateState === 'needs_profile') {
    return <CompleteProfileGate />;
  }
  if (gateState === 'active' && role) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }
  return <>{children}</>;
}

export function RequireUnverified({ children }: { children: ReactNode }) {
  const { gateState, role, initializingProfile } = useAuth();

  if (gateState === 'loading' || initializingProfile) {
    return <FullPageLoading />;
  }
  if (gateState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (gateState === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }
  if (gateState === 'needs_profile') {
    return <CompleteProfileGate />;
  }
  if (gateState === 'active' && role) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }
  return <>{children}</>;
}

export function RequireSuspended({ children }: { children: ReactNode }) {
  const { gateState, role, initializingProfile } = useAuth();

  if (gateState === 'loading' || initializingProfile) {
    return <FullPageLoading />;
  }
  if (gateState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (gateState === 'unverified') {
    return <Navigate to="/verify-email" replace />;
  }
  if (gateState === 'needs_profile') {
    return <CompleteProfileGate />;
  }
  if (gateState === 'active' && role) {
    return <Navigate to={getHomePathForRole(role)} replace />;
  }
  return <>{children}</>;
}

export function RequireRole({
  requiredRole,
  children,
}: {
  requiredRole: UserRole;
  children: ReactNode;
}) {
  const { gateState, role, status, initializingProfile } = useAuth();

  if (gateState === 'loading' || initializingProfile) {
    return <FullPageLoading />;
  }
  if (gateState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (gateState === 'unverified') {
    return <Navigate to="/verify-email" replace />;
  }
  if (gateState === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }
  if (gateState === 'needs_profile') {
    return <CompleteProfileGate />;
  }
  if (!canAccessRoleRoute(role, status, requiredRole)) {
    return <Navigate to={role ? getHomePathForRole(role) : '/login'} replace />;
  }
  return <>{children}</>;
}

export function HomeRedirect() {
  const { gateState, role, initializingProfile } = useAuth();

  if (gateState === 'loading' || initializingProfile) {
    return <FullPageLoading />;
  }
  if (gateState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }
  if (gateState === 'unverified') {
    return <Navigate to="/verify-email" replace />;
  }
  if (gateState === 'suspended') {
    return <Navigate to="/suspended" replace />;
  }
  if (gateState === 'needs_profile') {
    return <CompleteProfileGate />;
  }
  return <Navigate to={role ? getHomePathForRole(role) : '/login'} replace />;
}
