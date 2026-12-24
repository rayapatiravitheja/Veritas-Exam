import { useState } from 'react';
import { ForgotPasswordForm } from '../features/auth/ForgotPasswordForm';
import { LoginForm } from '../features/auth/LoginForm';
import { SignupForm } from '../features/auth/SignupForm';

type AuthMode = 'login' | 'signup' | 'reset';

export function LoginPage() {
  const [mode, setMode] = useState<AuthMode>('login');

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-slate-900 text-white font-semibold text-base tracking-tight mb-4">
            V
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Veritas Exam</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Timed online exams with teacher-led review
          </p>
        </div>

        <main className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          {mode !== 'reset' ? (
            <div
              role="tablist"
              aria-label="Account access"
              className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 mb-6"
            >
              <button
                type="button"
                role="tab"
                id="tab-login"
                aria-selected={mode === 'login'}
                aria-controls="panel-auth"
                onClick={() => setMode('login')}
                className={`rounded-md py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                id="tab-signup"
                aria-selected={mode === 'signup'}
                aria-controls="panel-auth"
                onClick={() => setMode('signup')}
                className={`rounded-md py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  mode === 'signup'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create account
              </button>
            </div>
          ) : (
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Reset password</h2>
          )}

          <div
            id="panel-auth"
            role={mode === 'reset' ? 'region' : 'tabpanel'}
            aria-labelledby={mode === 'login' ? 'tab-login' : mode === 'signup' ? 'tab-signup' : undefined}
          >
            {mode === 'login' && <LoginForm onForgotPassword={() => setMode('reset')} />}
            {mode === 'signup' && <SignupForm />}
            {mode === 'reset' && <ForgotPasswordForm onBackToLogin={() => setMode('login')} />}
          </div>
        </main>
      </div>
    </div>
  );
}
