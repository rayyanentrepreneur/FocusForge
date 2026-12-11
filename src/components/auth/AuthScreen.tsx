import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AuthScreen: React.FC = () => {
  const {
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    resetPassword,
    enterGuestMode,
  } = useApp();

  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const switchTab = (next: 'login' | 'signup') => {
    setTab(next);
    setIsForgotPassword(false);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!email.trim()) {
      setErrorMessage('Enter your email address.');
      return;
    }

    if (isForgotPassword) {
      setLoading(true);
      const res = await resetPassword(email);
      setLoading(false);
      if (res.success) {
        setSuccessMessage('Password reset email sent. Check your inbox.');
      } else {
        setErrorMessage(res.error || 'Could not send reset email.');
      }
      return;
    }

    if (!password) {
      setErrorMessage('Enter your password.');
      return;
    }

    if (tab === 'signup') {
      if (password.length < 6) {
        setErrorMessage('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      setLoading(true);
      const res = await signUpWithEmail(email, password, displayName);
      setLoading(false);
      if (!res.success) {
        setErrorMessage(res.error || 'Could not create account.');
      }
    } else {
      setLoading(true);
      const res = await signInWithEmail(email, password);
      setLoading(false);
      if (!res.success) {
        setErrorMessage(res.error || 'Could not sign in.');
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage('');
    setLoading(true);
    const res = await signInWithGoogle();
    setLoading(false);
    if (!res.success && res.error) {
      setErrorMessage(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A0A0A] text-neutral-950 dark:text-neutral-100 flex flex-col justify-between">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center rounded-md text-xs font-bold tracking-tight">
            FF
          </div>
          <span className="font-semibold text-base tracking-tight">FocusForge</span>
        </div>
        <span className="text-xs font-mono text-neutral-500">focusforge0.xyz</span>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-neutral-500">
              Study & Focus Workspace
            </p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.1] text-neutral-950 dark:text-white">
              Quiet structure for deep study and daily execution.
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-lg">
              Plan daily study blocks, manage tasks with subtasks and recurrence, run distraction-free Pomodoro sprints, and review real weekly progress synced across devices.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <div>
              <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                Pomodoro & Focus Mode
              </div>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                Background-accurate countdowns with full-screen focus view.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                Tasks & Study Planner
              </div>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                Daily blocks, weekly schedules, monthly calendar, and subtasks.
              </p>
            </div>
            <div>
              <div className="text-xs font-semibold text-neutral-950 dark:text-neutral-100">
                Local-First Sync
              </div>
              <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                Works offline and syncs automatically to your account.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Panel */}
        <div className="lg:col-span-6 w-full max-w-md lg:ml-auto">
          <div className="border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded-lg p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-neutral-950 dark:text-white">
                {isForgotPassword
                  ? 'Reset your password'
                  : tab === 'signup'
                  ? 'Create an account'
                  : 'Sign in to your workspace'}
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                {isForgotPassword
                  ? 'We will send a password recovery link to your email.'
                  : 'Access your tasks, planner, and focus history from any device.'}
              </p>
            </div>

            {!isForgotPassword && (
              <div className="grid grid-cols-2 border border-neutral-200 dark:border-neutral-800 rounded-md p-1 bg-neutral-50 dark:bg-neutral-950">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`py-2 text-xs font-medium rounded transition-colors ${
                    tab === 'login'
                      ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800'
                      : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('signup')}
                  className={`py-2 text-xs font-medium rounded transition-colors ${
                    tab === 'signup'
                      ? 'bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800'
                      : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="p-3 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md text-xs text-neutral-900 dark:text-neutral-100 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div className="p-3 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md text-xs text-neutral-900 dark:text-neutral-100 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMessage}</span>
                </div>
              )}

              {!isForgotPassword && tab === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Chen"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="you@example.com"
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                />
              </div>

              {!isForgotPassword && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                      Password
                    </label>
                    {tab === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsForgotPassword(true);
                          setErrorMessage('');
                          setSuccessMessage('');
                        }}
                        className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-2"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorMessage) setErrorMessage('');
                      }}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3 pr-10 py-2.5 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2.5 p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {!isForgotPassword && tab === 'signup' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Confirm Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errorMessage) setErrorMessage('');
                    }}
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors disabled:opacity-50 flex items-center justify-center gap-2 min-h-[44px]"
              >
                {loading ? (
                  <span>Please wait...</span>
                ) : isForgotPassword ? (
                  <span>Send Recovery Link</span>
                ) : tab === 'signup' ? (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              {isForgotPassword && (
                <button
                  type="button"
                  onClick={() => setIsForgotPassword(false)}
                  className="w-full py-1.5 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                >
                  Back to Sign In
                </button>
              )}
            </form>

            {!isForgotPassword && (
              <>
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-neutral-200 dark:border-neutral-800" />
                  </div>
                  <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                    <span className="bg-white dark:bg-[#111111] px-2.5 text-neutral-400">Or</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md bg-white dark:bg-neutral-950 hover:bg-neutral-50 dark:hover:bg-neutral-900 text-neutral-900 dark:text-neutral-100 transition-colors min-h-[44px]"
                >
                  Continue with Google
                </button>

                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80 text-center">
                  <button
                    type="button"
                    onClick={enterGuestMode}
                    className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                  >
                    Continue locally without an account
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-5 border-t border-neutral-100 dark:border-neutral-900 flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
        <span>FocusForge Productivity & Study Management</span>
        <span className="font-mono">https://focusforge0.xyz</span>
      </footer>
    </div>
  );
};
