import React from 'react';
import { Minimize2, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const FocusModeOverlay: React.FC = () => {
  const {
    focusModeOpen,
    setFocusModeOpen,
    timerMode,
    timerIsRunning,
    timerIsPaused,
    timerRemainingMs,
    timerTotalMs,
    timerSubject,
    timerLinkedTaskId,
    timerLearningResource,
    timerSessionNotes,
    setTimerSessionNotes,
    pomodoroCycle,
    settings,
    tasks,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    skipTimerPhase,
  } = useApp();

  if (!focusModeOpen) return null;

  const progressRatio = timerTotalMs > 0 ? (timerTotalMs - timerRemainingMs) / timerTotalMs : 0;
  const minutesDisplay = Math.floor(timerRemainingMs / 60000);
  const secondsDisplay = Math.floor((timerRemainingMs % 60000) / 1000);
  const formattedClock = `${String(minutesDisplay).padStart(2, '0')}:${String(secondsDisplay).padStart(2, '0')}`;
  const linkedTask = tasks.find((t) => t.id === timerLinkedTaskId);
  const interval = settings.longBreakInterval || 4;

  return (
    <div
      className="fixed inset-0 z-[65] bg-white dark:bg-[#0A0A0A] text-neutral-950 dark:text-white flex flex-col justify-between p-6 sm:p-10 animate-ff-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label="Distraction-free focus mode"
    >
      {/* Minimal Top Bar */}
      <div className="flex items-center justify-between max-w-4xl w-full mx-auto">
        <div className="text-xs font-mono text-neutral-500 uppercase tracking-widest">
          {timerMode === 'focus'
            ? `Focus · Cycle ${pomodoroCycle}/${interval}`
            : timerMode === 'short_break'
            ? 'Short Break'
            : 'Long Break'}
        </div>
        <button
          onClick={() => setFocusModeOpen(false)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors min-h-[40px]"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Exit Focus Mode</span>
        </button>
      </div>

      {/* Center Large Clock & Context */}
      <div className="max-w-2xl w-full mx-auto text-center space-y-8 my-auto">
        <div className="space-y-2">
          <div className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
            {timerSubject}
          </div>
          <h2 className="text-lg sm:text-xl font-medium text-neutral-900 dark:text-neutral-100">
            {linkedTask
              ? linkedTask.title
              : timerLearningResource
              ? timerLearningResource.title
              : 'Deep Study Session'}
          </h2>
        </div>

        <div className="text-7xl sm:text-9xl font-semibold font-mono tabular-nums tracking-tight">
          {formattedClock}
        </div>

        {/* Linear Progress Bar */}
        <div className="w-full max-w-md mx-auto h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
            style={{ width: `${Math.min(100, Math.round(progressRatio * 100))}%` }}
          />
        </div>

        <div className="flex items-center justify-center gap-3">
          {!timerIsRunning || timerIsPaused ? (
            <button
              onClick={timerIsPaused ? resumeTimer : startTimer}
              className="inline-flex items-center gap-2 px-8 py-3 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md min-h-[44px]"
            >
              <Play className="w-4 h-4" />
              <span>{timerIsPaused ? 'Resume' : 'Start Focus'}</span>
            </button>
          ) : (
            <button
              onClick={pauseTimer}
              className="inline-flex items-center gap-2 px-8 py-3 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-900 rounded-md min-h-[44px]"
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>
          )}

          {(timerIsRunning || timerIsPaused) && (
            <button
              onClick={resetTimer}
              title="Reset current phase"
              aria-label="Reset timer"
              className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={skipTimerPhase}
            title="Skip to next phase"
            aria-label="Skip phase"
            className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Optional Session Notes */}
        <div className="max-w-md mx-auto pt-2">
          <textarea
            rows={2}
            value={timerSessionNotes}
            onChange={(e) => setTimerSessionNotes(e.target.value)}
            placeholder="Capture a thought or takeaway without leaving focus..."
            className="w-full p-3 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-400 resize-none"
          />
        </div>
      </div>

      <div className="text-center text-[11px] text-neutral-500">
        Space to start or pause · Esc to exit focus mode
      </div>
    </div>
  );
};
