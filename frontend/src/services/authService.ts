import type { User } from '@supabase/supabase-js';
import { supabase } from '../supabase';
import type {
  AccountStatus,
  RoleAuditLog,
  UserProfile,
  UserRole,
} from '../types/auth';

function toDate(value: unknown): Date | null {
  if (typeof value === 'string' && value.length > 0) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (value instanceof Date) {
    return value;
  }
  return null;
}

function isUserRole(value: unknown): value is UserRole {
  return value === 'admin' || value === 'teacher' || value === 'student';
}

function isAccountStatus(value: unknown): value is AccountStatus {
  return value === 'active' || value === 'suspended';
}

export async function signUpWithEmail(params: {
  name: string;
  email: string;
  password: string;
}): Promise<User> {
  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: { display_name: params.name },
    },
  });
  if (error || !data.user) {
    throw error ?? new Error('Unable to create account.');
  }
  return data.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw error ?? new Error('Unable to sign in.');
  }
  return data.user;
}

export async function signOutUser(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  if (!user.email) throw new Error('User email is missing.');
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: user.email,
  });
  if (error) throw error;
}

export async function reloadCurrentUser(user: User): Promise<User> {
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    const { data: userData } = await supabase.auth.getUser();
    return userData.user ?? user;
  }
  return data.user ?? user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) throw error;
}

export async function getIdTokenClaims(
  user: User,
  forceRefresh = false
): Promise<{ role: UserRole | null; status: AccountStatus | null; emailVerified: boolean }> {
  let targetUser = user;
  if (forceRefresh) {
    const { data } = await supabase.auth.refreshSession();
    if (data.user) targetUser = data.user;
  }
  const appMeta = targetUser.app_metadata ?? {};
  const role = isUserRole(appMeta.role) ? appMeta.role : null;
  const status = isAccountStatus(appMeta.status) ? appMeta.status : null;
  return {
    role,
    status,
    emailVerified: Boolean(targetUser.email_confirmed_at),
  };
}

export async function callInitializeProfile(name: string): Promise<{
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  created: boolean;
}> {
  const { data, error } = await supabase.functions.invoke('initialize-profile', {
    body: { displayName: name },
  });
  if (error) throw error;
  return data;
}

export async function callAssignUserRole(params: {
  targetUid: string;
  role: UserRole;
  status: AccountStatus;
  reason?: string;
}): Promise<{
  targetUid: string;
  role: UserRole;
  status: AccountStatus;
  tokensRevoked: boolean;
  auditLogId: string;
}> {
  const { data, error } = await supabase.functions.invoke('assign-user-role', {
    body: params,
  });
  if (error) throw error;
  return data;
}

export async function fetchMyUserProfile(uid: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('users')
    .select('id, email, display_name, role, status, created_at')
    .eq('id', uid)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    uid: data.id,
    name: typeof data.display_name === 'string' ? data.display_name : '',
    email: typeof data.email === 'string' ? data.email : '',
    role: isUserRole(data.role) ? data.role : 'student',
    status: isAccountStatus(data.status) ? data.status : 'suspended',
    createdAt: toDate(data.created_at),
  };
}

export async function listUsersForAdmin(): Promise<UserProfile[]> {
  const { data, error } = await supabase
    .from('users')
    .select('id, email, display_name, role, status, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    uid: row.id,
    name: typeof row.display_name === 'string' ? row.display_name : '',
    email: typeof row.email === 'string' ? row.email : '',
    role: isUserRole(row.role) ? row.role : 'student',
    status: isAccountStatus(row.status) ? row.status : 'suspended',
    createdAt: toDate(row.created_at),
  }));
}

export async function listRoleAuditLogsForAdmin(): Promise<RoleAuditLog[]> {
  const { data, error } = await supabase
    .from('role_audit_logs')
    .select('id, actor_uid, target_uid, old_role, new_role, old_status, new_status, reason, created_at')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    actorUid: typeof row.actor_uid === 'string' ? row.actor_uid : '',
    targetUid: typeof row.target_uid === 'string' ? row.target_uid : '',
    from: {
      role: isUserRole(row.old_role) ? row.old_role : 'student',
      status: isAccountStatus(row.old_status) ? row.old_status : 'active',
    },
    to: {
      role: isUserRole(row.new_role) ? row.new_role : 'student',
      status: isAccountStatus(row.new_status) ? row.new_status : 'active',
    },
    reason: typeof row.reason === 'string' ? row.reason : '',
    at: toDate(row.created_at),
  }));
}
