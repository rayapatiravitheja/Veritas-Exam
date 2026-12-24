import { useAuth } from './AuthContext';

export function SuspendedView() {
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <main className="w-full max-w-md bg-white border border-amber-200 rounded-xl p-8">
        <p className="text-xs font-medium uppercase tracking-wider text-amber-700">
          Account Restricted
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          Account suspended
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Access for{' '}
          <span className="font-medium text-slate-900">{user?.email ?? 'this account'}</span> has
          been suspended by an administrator. Contact your institution administrator if you believe
          this is an error.
        </p>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 transition-colors"
        >
          Sign out
        </button>
      </main>
    </div>
  );
}
