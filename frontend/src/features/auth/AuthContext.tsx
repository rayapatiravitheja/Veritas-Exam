import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../supabase';
import {
  callInitializeProfile,
  fetchMyUserProfile,
  getIdTokenClaims,
  reloadCurrentUser,
  signOutUser,
} from '../../services/authService';
import type {
  AccountStatus,
  AuthGateState,
  UserProfile,
  UserRole,
} from '../../types/auth';
import { normalizeAuthError, resolveUserGate } from '../../utils/authValidation';

export type AppUser = User & {
  uid: string;
  displayName: string | null;
};

function toAppUser(user: User): AppUser {
  const displayName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : null;
  return Object.assign(user, { uid: user.id, displayName });
}

interface AuthContextValue {
  authReady: boolean;
  gateState: AuthGateState;
  user: AppUser | null;
  profile: UserProfile | null;
  role: UserRole | null;
  status: AccountStatus | null;
  initializingProfile: boolean;
  error: string | null;
  clearError: () => void;
  signOut: () => Promise<void>;
  refreshAuth: (forceTokenRefresh?: boolean) => Promise<void>;
  completeProfile: (displayName: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveFallbackName(user: User): string | null {
  const fromProfile = typeof user.user_metadata?.display_name === 'string'
    ? user.user_metadata.display_name.trim()
    : '';
  if (fromProfile && fromProfile.length >= 1) {
    return fromProfile.slice(0, 120);
  }
  const email = user.email?.trim() ?? '';
  const localPart = email.split('@')[0]?.trim() ?? '';
  if (localPart.length >= 1) {
    return localPart.slice(0, 120);
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [initializingProfile, setInitializingProfile] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initAttemptedUidRef = useRef<string | null>(null);
  const mountIdRef = useRef(0);

  const clearError = useCallback(() => setError(null), []);

  const syncUserState = useCallback(async (nextUser: User | null, forceTokenRefresh = false) => {
    const syncId = ++mountIdRef.current;

    if (!nextUser) {
      initAttemptedUidRef.current = null;
      setUser(null);
      setProfile(null);
      setRole(null);
      setStatus(null);
      setEmailVerified(false);
      setInitializingProfile(false);
      setError(null);
      setAuthReady(true);
      return;
    }

    setUser(toAppUser(nextUser));
    setError(null);

    try {
      const claims = await getIdTokenClaims(nextUser, forceTokenRefresh);
      if (syncId !== mountIdRef.current) return;

      setEmailVerified(claims.emailVerified);

      if (!claims.emailVerified) {
        setRole(null);
        setStatus(null);
        setProfile(null);
        setAuthReady(true);
        return;
      }

      let resolvedRole = claims.role;
      let resolvedStatus = claims.status;

      if ((!resolvedRole || !resolvedStatus) && initAttemptedUidRef.current !== nextUser.id) {
        const candidateName = deriveFallbackName(nextUser);
        if (candidateName) {
          initAttemptedUidRef.current = nextUser.id;
          setInitializingProfile(true);
          try {
            await callInitializeProfile(candidateName);
            const refreshed = await getIdTokenClaims(nextUser, true);
            if (syncId !== mountIdRef.current) return;
            resolvedRole = refreshed.role;
            resolvedStatus = refreshed.status;
          } catch (initErr) {
            if (syncId !== mountIdRef.current) return;
            setError(
              normalizeAuthError(
                initErr,
                'Could not finish setting up your account profile. Please retry.'
              )
            );
          } finally {
            if (syncId === mountIdRef.current) {
              setInitializingProfile(false);
            }
          }
        }
      }

      setRole(resolvedRole);
      setStatus(resolvedStatus);

      if (resolvedRole && resolvedStatus === 'active') {
        try {
          const docProfile = await fetchMyUserProfile(nextUser.id);
          if (syncId !== mountIdRef.current) return;
          setProfile(docProfile);
        } catch (profileErr) {
          if (syncId !== mountIdRef.current) return;
          setProfile(null);
          setError(
            normalizeAuthError(profileErr, 'Could not load your account profile details.')
          );
        }
      } else {
        setProfile(null);
      }
    } catch (err) {
      if (syncId !== mountIdRef.current) return;
      setError(normalizeAuthError(err, 'Could not verify your session. Please sign in again.'));
    } finally {
      if (syncId === mountIdRef.current) {
        setAuthReady(true);
      }
    }
  }, []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      void syncUserState(data.session?.user ?? null, false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      void syncUserState(session?.user ?? null, false);
    });
    return () => {
      mountIdRef.current += 1;
      subscription.subscription.unsubscribe();
    };
  }, [syncUserState]);

  const refreshAuth = useCallback(
    async (forceTokenRefresh = true) => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        await syncUserState(null, false);
        return;
      }
      const reloaded = await reloadCurrentUser(data.user);
      await syncUserState(reloaded, forceTokenRefresh);
    },
    [syncUserState]
  );

  const completeProfile = useCallback(
    async (displayName: string) => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      setError(null);
      setInitializingProfile(true);
      try {
        await callInitializeProfile(displayName);
        initAttemptedUidRef.current = data.user.id;
        await syncUserState(data.user, true);
      } catch (err) {
        setError(
          normalizeAuthError(err, 'Could not initialize your account profile. Please try again.')
        );
        throw err;
      } finally {
        setInitializingProfile(false);
      }
    },
    [syncUserState]
  );

  const handleSignOut = useCallback(async () => {
    setError(null);
    await signOutUser();
  }, []);

  const gateState = useMemo(
    () =>
      resolveUserGate({
        authReady,
        hasFirebaseUser: user !== null,
        emailVerified,
        role,
        status,
      }),
    [authReady, user, emailVerified, role, status]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      gateState,
      user,
      profile,
      role,
      status,
      initializingProfile,
      error,
      clearError,
      signOut: handleSignOut,
      refreshAuth,
      completeProfile,
    }),
    [
      authReady,
      gateState,
      user,
      profile,
      role,
      status,
      initializingProfile,
      error,
      clearError,
      handleSignOut,
      refreshAuth,
      completeProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
