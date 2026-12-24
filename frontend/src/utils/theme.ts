export interface RoleAccentTokens {
  badge: string;
  activeNav: string;
  avatar: string;
  softPill: string;
  button: string;
}

export function getRoleAccent(role: string | null): RoleAccentTokens {
  if (role === 'admin') {
    return {
      badge: 'bg-indigo-600 dark:bg-indigo-500 text-white',
      activeNav: 'bg-indigo-600 dark:bg-indigo-500 text-white font-medium shadow-xs',
      avatar: 'bg-indigo-600 dark:bg-indigo-500 text-white',
      softPill: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      button: 'bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white',
    };
  }
  if (role === 'teacher') {
    return {
      badge: 'bg-teal-600 dark:bg-teal-500 text-white',
      activeNav: 'bg-teal-600 dark:bg-teal-500 text-white font-medium shadow-xs',
      avatar: 'bg-teal-600 dark:bg-teal-500 text-white',
      softPill: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
      button: 'bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400 text-white',
    };
  }
  if (role === 'student') {
    return {
      badge: 'bg-blue-600 dark:bg-blue-500 text-white',
      activeNav: 'bg-blue-600 dark:bg-blue-500 text-white font-medium shadow-xs',
      avatar: 'bg-blue-600 dark:bg-blue-500 text-white',
      softPill: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      button: 'bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400 text-white',
    };
  }
  return {
    badge: 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900',
    activeNav: 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-medium shadow-xs',
    avatar: 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900',
    softPill: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    button: 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900',
  };
}

export const STATUS_BADGES = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  pending: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  error: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
} as const;
