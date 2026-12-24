import { useCallback, useEffect, useState } from 'react';
import { callAssignUserRole, listUsersForAdmin } from '../../services/authService';
import type { AccountStatus, UserProfile, UserRole } from '../../types/auth';
import { formatRoleLabel, normalizeAuthError } from '../../utils/authValidation';
import { useAuth } from '../auth/AuthContext';

interface AdminUsersPanelProps {
  onRoleChanged: () => void;
}

interface PendingChange {
  target: UserProfile;
  role: UserRole;
  status: AccountStatus;
  reason: string;
}

export function AdminUsersPanel({ onRoleChanged }: AdminUsersPanelProps) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [submittingUid, setSubmittingUid] = useState<string | null>(null);

  const [draftRoles, setDraftRoles] = useState<Record<string, UserRole>>({});
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AccountStatus>>({});
  const [draftReasons, setDraftReasons] = useState<Record<string, string>>({});
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listUsersForAdmin();
      setUsers(list);
      const nextRoles: Record<string, UserRole> = {};
      const nextStatuses: Record<string, AccountStatus> = {};
      for (const item of list) {
        nextRoles[item.uid] = item.role;
        nextStatuses[item.uid] = item.status;
      }
      setDraftRoles(nextRoles);
      setDraftStatuses(nextStatuses);
    } catch (err) {
      setLoadError(normalizeAuthError(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function requestChange(target: UserProfile) {
    setActionError(null);
    setActionSuccess(null);

    const nextRole = draftRoles[target.uid] ?? target.role;
    const nextStatus = draftStatuses[target.uid] ?? target.status;
    const reason = (draftReasons[target.uid] ?? '').trim();

    if (nextRole === target.role && nextStatus === target.status) {
      setActionError('Choose a different role or status before saving.');
      return;
    }

    setPendingChange({ target, role: nextRole, status: nextStatus, reason });
  }

  async function confirmChange() {
    if (!pendingChange) return;
    const { target, role, status, reason } = pendingChange;

    setSubmittingUid(target.uid);
    setActionError(null);
    setActionSuccess(null);
    try {
      const payload: {
        targetUid: string;
        role: UserRole;
        status: AccountStatus;
        reason?: string;
      } = {
        targetUid: target.uid,
        role,
        status,
      };
      if (reason.length > 0) {
        payload.reason = reason;
      }
      const result = await callAssignUserRole(payload);
      setPendingChange(null);
      setDraftReasons((prev) => ({ ...prev, [target.uid]: '' }));
      setActionSuccess(
        `Updated ${target.email || target.uid} to ${formatRoleLabel(result.role)} (${result.status}).${
          result.tokensRevoked ? ' Active sessions revoked.' : ''
        }`
      );
      await loadUsers();
      onRoleChanged();
    } catch (err) {
      setActionError(normalizeAuthError(err, 'Could not update user role or status.'));
    } finally {
      setSubmittingUid(null);
    }
  }

  const query = search.trim().toLowerCase();
  const visibleUsers = users.filter((item) => {
    if (roleFilter !== 'all' && item.role !== roleFilter) return false;
    if (statusFilter !== 'all' && item.status !== statusFilter) return false;
    if (query) {
      const hay = `${item.name} ${item.email} ${item.uid}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  return (
    <section
      aria-labelledby="admin-users-heading"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="admin-users-heading" className="text-base font-semibold text-slate-900">
            Users and roles ({visibleUsers.length}
            {visibleUsers.length !== users.length ? ` of ${users.length}` : ''})
          </h2>
          <p className="text-sm text-slate-600">
            Changes update custom claims on the server and write an immutable audit log entry.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="admin-users-search" className="sr-only">
            Search users by name, email, or UID
          </label>
          <input
            id="admin-users-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email…"
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
          <label htmlFor="admin-users-role-filter" className="sr-only">
            Filter users by role
          </label>
          <select
            id="admin-users-role-filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="all">All roles</option>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
          </select>
          <label htmlFor="admin-users-status-filter" className="sr-only">
            Filter users by status
          </label>
          <select
            id="admin-users-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60"
          >
            Refresh
          </button>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="m-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {loadError}
        </div>
      )}

      {actionError && (
        <div role="alert" className="mx-6 mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="mx-6 mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {actionSuccess}
        </div>
      )}

      {pendingChange && (
        <div
          role="region"
          aria-label="Confirm role change"
          className="mx-6 mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-sm text-amber-950">
            <p className="font-medium">
              Update {pendingChange.target.email || pendingChange.target.uid}?
            </p>
            <p className="mt-0.5">
              From{' '}
              <span className="font-medium">
                {formatRoleLabel(pendingChange.target.role)} ({pendingChange.target.status})
              </span>{' '}
              to{' '}
              <span className="font-medium">
                {formatRoleLabel(pendingChange.role)} ({pendingChange.status})
              </span>
              .
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={submittingUid !== null}
              onClick={() => setPendingChange(null)}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submittingUid !== null}
              onClick={() => void confirmChange()}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:opacity-60"
            >
              {submittingUid ? 'Saving…' : 'Confirm change'}
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 overflow-x-auto">
        {loading ? (
          <p className="px-6 py-8 text-sm text-slate-600">Loading users…</p>
        ) : users.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No user profiles found yet.</p>
        ) : visibleUsers.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">No users match the current filters.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-y border-slate-200 text-xs font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-6 py-3">User</th>
                <th scope="col" className="px-4 py-3">Role</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Reason (optional)</th>
                <th scope="col" className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleUsers.map((item) => {
                const isSelf = currentUser?.uid === item.uid;
                const nextRole = draftRoles[item.uid] ?? item.role;
                const nextStatus = draftStatuses[item.uid] ?? item.status;
                const unchanged = nextRole === item.role && nextStatus === item.status;
                const selfRestricted = isSelf && (nextRole !== 'admin' || nextStatus !== 'active');

                return (
                  <tr key={item.uid} className="align-middle">
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900">
                        {item.name || 'Unnamed user'}
                        {isSelf && (
                          <span className="ml-2 text-xs font-normal text-slate-500">(you)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">{item.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <label htmlFor={`role-${item.uid}`} className="sr-only">
                        Role for {item.email || item.uid}
                      </label>
                      <select
                        id={`role-${item.uid}`}
                        value={nextRole}
                        disabled={submittingUid === item.uid}
                        onChange={(e) =>
                          setDraftRoles((prev) => ({
                            ...prev,
                            [item.uid]: e.target.value as UserRole,
                          }))
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                      >
                        <option value="student">Student</option>
                        <option value="teacher">Teacher</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <label htmlFor={`status-${item.uid}`} className="sr-only">
                        Status for {item.email || item.uid}
                      </label>
                      <select
                        id={`status-${item.uid}`}
                        value={nextStatus}
                        disabled={submittingUid === item.uid}
                        onChange={(e) =>
                          setDraftStatuses((prev) => ({
                            ...prev,
                            [item.uid]: e.target.value as AccountStatus,
                          }))
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                      >
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <label htmlFor={`reason-${item.uid}`} className="sr-only">
                        Reason for {item.email || item.uid}
                      </label>
                      <input
                        id={`reason-${item.uid}`}
                        type="text"
                        maxLength={240}
                        placeholder="Optional audit note"
                        value={draftReasons[item.uid] ?? ''}
                        disabled={submittingUid === item.uid}
                        onChange={(e) =>
                          setDraftReasons((prev) => ({
                            ...prev,
                            [item.uid]: e.target.value,
                          }))
                        }
                        className="w-full min-w-44 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
                      />
                    </td>
                    <td className="px-6 py-3 text-right">
                      <button
                        type="button"
                        disabled={unchanged || selfRestricted || submittingUid !== null}
                        onClick={() => requestChange(item)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        Save
                      </button>
                      {selfRestricted && (
                        <p className="mt-1 text-xs text-amber-700">Cannot self-demote or suspend</p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
