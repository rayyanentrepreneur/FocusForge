import React, { useEffect, useCallback } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

export const OnboardingModal: React.FC = () => {
  const {
    onboardingModalOpen,
    setOnboardingModalOpen,
    updateSettings,
    setActiveTab,
    setQuickNewTaskModalOpen,
    loadSampleData,
    currentUser,
  } = useApp();
  const { showToast } = useToast();

  const handleDismiss = useCallback(() => {
    updateSettings({ onboarded: true });
    setOnboardingModalOpen(false);
  }, [updateSettings, setOnboardingModalOpen]);

  useEffect(() => {
    if (!onboardingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onboardingModalOpen, handleDismiss]);

  if (!onboardingModalOpen) return null;

  const handleCreateTask = () => {
    handleDismiss();
    setActiveTab('tasks');
    setQuickNewTaskModalOpen(true);
  };

  const handleStartSession = () => {
    handleDismiss();
    setActiveTab('timer');
  };

  const handleDemo = () => {
    loadSampleData();
    handleDismiss();
    setActiveTab('dashboard');
    showToast({ title: 'Sample study data loaded', variant: 'success' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={handleDismiss}
    >
      <div
        className="animate-ff-modal w-full max-w-xl bg-white dark:bg-[#111111] rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-lg overflow-hidden"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 sm:p-8 border-b border-neutral-200 dark:border-neutral-800 relative">
          <button
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            aria-label="Close welcome guide"
          >
            <X className="w-4 h-4" />
          </button>

          <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 mb-1">
            Getting Started
          </p>
          <h2 className="text-xl font-semibold text-neutral-950 dark:text-white tracking-tight">
            Welcome to FocusForge
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Structured tasks, study planning, and deep focus sessions in a quiet workspace.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
              <div className="text-xs font-mono font-semibold text-neutral-500 mb-1.5">01</div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                Organize Tasks
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Set priorities, subtasks, due dates, and recurring schedules.
              </p>
            </div>

            <div className="p-4 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
              <div className="text-xs font-mono font-semibold text-neutral-500 mb-1.5">02</div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                Plan Your Days
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Schedule study blocks across daily, weekly, and monthly views.
              </p>
            </div>

            <div className="p-4 rounded-md border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
              <div className="text-xs font-mono font-semibold text-neutral-500 mb-1.5">03</div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-1">
                Focus & Review
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Run Pomodoro sprints, log notes, and inspect real weekly progress.
              </p>
            </div>
          </div>

          <p className="text-xs text-neutral-500 leading-relaxed">
            {currentUser
              ? 'Your workspace syncs automatically to your signed-in account and queues updates whenever you work offline.'
              : 'Data is saved locally in your browser. Sign in anytime from the header or Settings to sync across devices.'}
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              onClick={handleDemo}
              className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 rounded-md transition-colors"
            >
              Load Sample Data
            </button>
            <button
              onClick={handleCreateTask}
              className="px-4 py-2 text-xs font-medium text-neutral-900 dark:text-white border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-900 rounded-md transition-colors"
            >
              Create First Task
            </button>
            <button
              onClick={handleStartSession}
              className="px-5 py-2 text-xs font-semibold text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 rounded-md transition-colors"
            >
              Start Focus Session
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
