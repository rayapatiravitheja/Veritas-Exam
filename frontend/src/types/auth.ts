export type UserRole = 'admin' | 'teacher' | 'student';

export type AccountStatus = 'active' | 'suspended';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: Date | null;
}

export interface RoleStatusPair {
  role: UserRole;
  status: AccountStatus;
}

export interface RoleAuditLog {
  id: string;
  actorUid: string;
  targetUid: string;
  from: RoleStatusPair;
  to: RoleStatusPair;
  reason: string;
  at: Date | null;
}

export type AuthGateState =
  | 'loading'
  | 'unauthenticated'
  | 'unverified'
  | 'suspended'
  | 'needs_profile'
  | 'active';
