import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    authModalTab,
    setAuthModalTab,
    signUpWithEmail,
    signInWithEmail,
    resetPassword,
    signInWithGoogle,
  } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (authModalOpen) {
      setErrorMessage('');
      setSuccessMessage('');
      setIsForgotPassword(false);
    }
  }, [authModalOpen, authModalTab]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        e.preventDefault();
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, loading, setAuthModalOpen]);

  if (!authModalOpen) return null;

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
        setErrorMessage(res.error || 'Failed to send reset link.');
      }
      return;
    }

    if (!password) {
      setErrorMessage('Enter your password.');
      return;
    }

    if (authModalTab === 'signup') {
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
      if (res.success) {
        setAuthModalOpen(false);
      } else {
        setErrorMessage(res.error || 'Failed to create account.');
      }
    } else {
      setLoading(true);
      const res = await signInWithEmail(email, password);
      setLoading(false);
      if (res.success) {
        setAuthModalOpen(false);
      } else {
        setErrorMessage(res.error || 'Failed to sign in.');
      }
    }
  };

  const handleGoogleClick = async () => {
    setLoading(true);
    setErrorMessage('');
    const res = await signInWithGoogle();
    setLoading(false);
    if (res.success) {
      setAuthModalOpen(false);
    } else if (res.error) {
      setErrorMessage(res.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={() => !loading && setAuthModalOpen(false)}
    >
      <div
        className="animate-ff-modal w-full max-w-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-lg overflow-hidden"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
              {isForgotPassword
                ? 'Reset Password'
                : authModalTab === 'signup'
                ? 'Create FocusForge Account'
                : 'Sign In to Sync'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Connect your local workspace to cloud sync across devices.
            </p>
          </div>
          <button
            onClick={() => setAuthModalOpen(false)}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isForgotPassword && (
          <div className="px-6 pt-4">
            <div className="grid grid-cols-2 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('login');
                  setErrorMessage('');
                }}
                className={`py-1.5 text-xs font-medium rounded transition-colors ${
                  authModalTab === 'login'
                    ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800'
                    : 'text-neutral-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('signup');
                  setErrorMessage('');
                }}
                className={`py-1.5 text-xs font-medium rounded transition-colors ${
                  authModalTab === 'signup'
                    ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white border border-neutral-200 dark:border-neutral-800'
                    : 'text-neutral-500'
                }`}
              >
                Create Account
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {!isForgotPassword && authModalTab === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Chen"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
            />
          </div>

          {!isForgotPassword && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Password
                </label>
                {authModalTab === 'login' && (
                  <button
                    type="button"
                    onClick={() => setIsForgotPassword(true)}
                    className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline"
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
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 pr-10 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2 p-1 text-neutral-400 hover:text-neutral-800 dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {!isForgotPassword && authModalTab === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Confirm Password
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 text-xs font-semibold rounded-md bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : isForgotPassword
              ? 'Send Recovery Email'
              : authModalTab === 'signup'
              ? 'Create Account'
              : 'Sign In'}
          </button>

          {isForgotPassword && (
            <button
              type="button"
              onClick={() => setIsForgotPassword(false)}
              className="w-full text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              Back to Sign In
            </button>
          )}

          {!isForgotPassword && (
            <>
              <div className="relative my-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-neutral-200 dark:border-neutral-800" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase">
                  <span className="bg-white dark:bg-[#111111] px-2 text-neutral-400">Or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleClick}
                disabled={loading}
                className="w-full py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
              >
                Continue with Google
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
