import type { AccountStatus, AuthGateState, UserRole } from '../types/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function resolveUserGate(params: {
  authReady: boolean;
  hasFirebaseUser: boolean;
  emailVerified: boolean;
  role: UserRole | null;
  status: AccountStatus | null;
}): AuthGateState {
  if (!params.authReady) return 'loading';
  if (!params.hasFirebaseUser) return 'unauthenticated';
  if (!params.emailVerified) return 'unverified';
  if (!params.role || !params.status) return 'needs_profile';
  if (params.status === 'suspended') return 'suspended';
  return 'active';
}

export function canAccessRoleRoute(
  role: UserRole | null,
  status: AccountStatus | null,
  requiredRole: UserRole
): boolean {
  return status === 'active' && role === requiredRole;
}

export function getHomePathForRole(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'teacher':
      return '/teacher';
    case 'student':
      return '/student';
  }
}

export function validateDisplayName(raw: string):
  | { ok: true; value: string }
  | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (trimmed.length < 1) {
    return { ok: false, message: 'Enter your full name.' };
  }
  if (trimmed.length > 120) {
    return { ok: false, message: 'Name must be 120 characters or fewer.' };
  }
  return { ok: true, value: trimmed };
}

export function validateAuthCredentials(
  email: string,
  password: string
): { ok: true; email: string; password: string } | { ok: false; message: string } {
  const trimmedEmail = email.trim();
  if (!EMAIL_REGEX.test(trimmedEmail)) {
    return { ok: false, message: 'Enter a valid email address.' };
  }
  if (password.length < 8) {
    return { ok: false, message: 'Password must be at least 8 characters.' };
  }
  return { ok: true, email: trimmedEmail, password };
}

export function normalizeAuthError(error: unknown, fallback: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  if (code.includes('invalid-credential') || code.includes('wrong-password')) {
    return 'Incorrect email or password.';
  }
  if (code.includes('user-not-found')) {
    return 'No account found with that email address.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code.includes('weak-password')) {
    return 'Choose a stronger password (at least 8 characters).';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Email/Password sign-in is not enabled yet in the Firebase Console.';
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.replace(/^Firebase:\s*/i, '');
  }
  return fallback;
}

export function formatRoleLabel(role: UserRole): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}
