import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TimerMode } from '../../types';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { hasNotificationPermission, requestNotificationPermission } from '../../utils/notifications';

export const FocusTimerView: React.FC = () => {
  const {
    settings,
    updateSettings,
    subjects,
    tasks,
    setSelectedTaskForTimer,
    timerMode,
    timerIsRunning,
    timerIsPaused,
    timerRemainingMs,
    timerTotalMs,
    timerSubject,
    timerLinkedTaskId,
    timerLearningResource,
    timerDistractions,
    timerSessionNotes,
    pomodoroCycle,
    focusModeOpen,
    timerCelebration,
    setTimerSubject,
    setTimerLinkedTaskId,
    clearTimerLearningResource,
    setTimerSessionNotes,
    setFocusModeOpen,
    dismissTimerCelebration,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    skipTimerPhase,
    switchTimerMode,
    finishEarlyAndLog,
    recordDistraction,
  } = useApp();

  const { showToast } = useToast();
  const [isDistractionModalOpen, setIsDistractionModalOpen] = useState(false);
  const [customDistractionNote, setCustomDistractionNote] = useState('');
  const [confirmAction, setConfirmAction] = useState<null | {
    type: 'reset' | 'switch' | 'finish_early';
    nextMode?: TimerMode;
    minutes?: number;
  }>(null);

  useEffect(() => {
    if (!isDistractionModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsDistractionModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isDistractionModalOpen]);

  const handleRequestSwitchMode = (mode: TimerMode) => {
    if (mode === timerMode) return;
    if (timerIsRunning || timerIsPaused) {
      setConfirmAction({ type: 'switch', nextMode: mode });
      return;
    }
    switchTimerMode(mode);
  };

  const handleRequestReset = () => {
    if (timerIsRunning || timerIsPaused) {
      setConfirmAction({ type: 'reset' });
      return;
    }
    resetTimer();
  };

  const handleRequestFinishEarly = () => {
    const elapsedMinutes = Math.round((timerTotalMs - timerRemainingMs) / 60000);
    if (elapsedMinutes < 1) {
      showToast({
        title: 'Session too short to log',
        description: 'Complete at least 1 minute before logging an early session.',
        variant: 'error',
      });
      return;
    }
    setConfirmAction({ type: 'finish_early', minutes: elapsedMinutes });
  };

  const handleConfirmAction = () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'reset') {
      resetTimer();
    } else if (confirmAction.type === 'switch' && confirmAction.nextMode) {
      switchTimerMode(confirmAction.nextMode);
    } else if (confirmAction.type === 'finish_early') {
      finishEarlyAndLog();
      showToast({
        title: 'Focus session logged',
        description: `Saved ${confirmAction.minutes} minutes to your study history.`,
        variant: 'success',
      });
    }
    setConfirmAction(null);
  };

  const handleEnableNotifications = async () => {
    const granted = await requestNotificationPermission();
    updateSettings({ notificationsEnabled: granted });
    if (!granted) {
      showToast({
        title: 'Notifications blocked',
        description: 'Enable browser notifications in your site settings to receive phase alerts.',
        variant: 'error',
      });
    } else {
      showToast({ title: 'Session alerts enabled', variant: 'success' });
    }
  };

  const handleAddDistraction = (note?: string) => {
    recordDistraction(note);
    setCustomDistractionNote('');
    setIsDistractionModalOpen(false);
    showToast({ title: 'Distraction logged' });
  };

  const progressRatio = timerTotalMs > 0 ? (timerTotalMs - timerRemainingMs) / timerTotalMs : 0;
  const radius = 122;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressRatio * circumference;

  const minutesDisplay = Math.floor(timerRemainingMs / 60000);
  const secondsDisplay = Math.floor((timerRemainingMs % 60000) / 1000);
  const formattedClock = `${String(minutesDisplay).padStart(2, '0')}:${String(secondsDisplay).padStart(2, '0')}`;

  const linkedTask = tasks.find((t) => t.id === timerLinkedTaskId);
  const pendingTasks = tasks.filter((t) => !t.completed);
  const interval = settings.longBreakInterval || 4;

  const quickDistractions = [
    'Phone notification',
    'Browser tab drift',
    'Environment noise',
    'Fatigue or mind wandered',
  ];

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6">
      {/* Completion Banner */}
      {timerCelebration.show && (
        <div className="p-4 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-lg flex items-center justify-between gap-4 animate-ff-fade-up">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-neutral-950 dark:text-white shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                {timerCelebration.mode === 'focus'
                  ? 'Focus session recorded'
                  : 'Break completed'}
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400">
                {timerCelebration.mode === 'focus'
                  ? `Saved ${timerCelebration.duration} minutes to your study history and analytics.`
                  : 'Break finished. Ready for the next study interval.'}
              </p>
            </div>
          </div>
          <button
            onClick={dismissTimerCelebration}
            className="p-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mode Switcher + Cycle Status */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
          {(
            [
              { id: 'focus', label: `Focus (${settings.focusDurationMinutes}m)` },
              { id: 'short_break', label: `Short Break (${settings.shortBreakMinutes}m)` },
              { id: 'long_break', label: `Long Break (${settings.longBreakMinutes}m)` },
            ] as { id: TimerMode; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => handleRequestSwitchMode(item.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors ${
                timerMode === item.id
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-neutral-500 font-mono">
          <span>
            Cycle {pomodoroCycle} of {interval}
          </span>
          <button
            onClick={() => setFocusModeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-sans font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Focus Mode</span>
          </button>
        </div>
      </div>

      {/* Main Timer Surface */}
      <div className="p-6 sm:p-10 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] flex flex-col items-center text-center space-y-6">
        {/* Task & Subject Pickers */}
        <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <div>
            <label className="block text-[11px] font-medium text-neutral-500 mb-1">
              Category / Subject
            </label>
            <select
              value={timerSubject}
              onChange={(e) => setTimerSubject(e.target.value)}
              disabled={timerIsRunning}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-neutral-100 disabled:opacity-60"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-neutral-500 mb-1">
              Linked Task
            </label>
            <select
              value={timerLinkedTaskId}
              onChange={(e) => {
                const id = e.target.value;
                setTimerLinkedTaskId(id);
                const t = tasks.find((item) => item.id === id);
                if (t) {
                  setTimerSubject(t.subject);
                  setSelectedTaskForTimer(t);
                } else {
                  setSelectedTaskForTimer(null);
                }
              }}
              disabled={timerIsRunning}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-neutral-100 disabled:opacity-60"
            >
              <option value="">No task linked</option>
              {pendingTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {timerLearningResource && (
          <div className="w-full max-w-lg px-3.5 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 rounded-md flex items-center justify-between gap-3 text-xs text-left">
            <div className="min-w-0 truncate">
              <span className="font-mono uppercase text-[10px] text-neutral-500 mr-2">
                {timerLearningResource.type}
              </span>
              <span className="font-medium text-neutral-900 dark:text-neutral-100">
                {timerLearningResource.title}
              </span>
            </div>
            {!timerIsRunning && (
              <button
                onClick={clearTimerLearningResource}
                className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white shrink-0"
                aria-label="Clear linked learning resource"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Monochrome SVG Clock */}
        <div className="relative flex items-center justify-center">
          <svg className="w-64 h-64 sm:w-76 sm:h-76 -rotate-90">
            <circle
              cx="50%"
              cy="50%"
              r={radius}
              className="text-neutral-200 dark:text-neutral-800 stroke-current"
              strokeWidth="4"
              fill="transparent"
            />
            <circle
              cx="50%"
              cy="50%"
              r={radius}
              className="text-neutral-950 dark:text-white stroke-current transition-all duration-300"
              strokeWidth="4"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>

          <div className="absolute flex flex-col items-center justify-center px-6">
            <span className="text-[11px] uppercase tracking-[0.15em] text-neutral-500 font-medium mb-1">
              {timerIsRunning && !timerIsPaused
                ? timerMode === 'focus'
                  ? 'Focusing'
                  : 'Break'
                : timerIsPaused
                ? 'Paused'
                : 'Ready'}
            </span>
            <div className="text-5xl sm:text-6xl font-semibold font-mono tabular-nums tracking-tight text-neutral-950 dark:text-white">
              {formattedClock}
            </div>
            <div className="mt-2 text-xs text-neutral-500 max-w-[220px] truncate">
              {linkedTask
                ? linkedTask.title
                : timerLearningResource
                ? timerLearningResource.title
                : timerSubject}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-2.5 flex-wrap">
          {!timerIsRunning || timerIsPaused ? (
            <button
              onClick={timerIsPaused ? resumeTimer : startTimer}
              className="inline-flex items-center gap-2 px-7 py-3 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md transition-colors min-h-[44px]"
            >
              <Play className="w-4 h-4" />
              <span>{timerIsPaused ? 'Resume' : 'Start'}</span>
            </button>
          ) : (
            <button
              onClick={pauseTimer}
              className="inline-flex items-center gap-2 px-7 py-3 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 text-neutral-950 dark:text-white hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded-md transition-colors min-h-[44px]"
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>
          )}

          <button
            onClick={handleRequestReset}
            disabled={!timerIsRunning && !timerIsPaused && timerRemainingMs === timerTotalMs}
            className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white disabled:opacity-40 transition-colors"
            title="Reset timer (R)"
            aria-label="Reset timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={skipTimerPhase}
            className="p-3 min-w-[44px] min-h-[44px] flex items-center justify-center border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white transition-colors"
            title="Skip to next phase"
            aria-label="Skip phase"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Confirmation Prompt */}
        {confirmAction && (
          <div className="w-full max-w-md p-3.5 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-left">
            <span className="text-neutral-800 dark:text-neutral-200">
              {confirmAction.type === 'reset'
                ? 'Reset active timer and clear current session?'
                : confirmAction.type === 'switch'
                ? 'Discard current session and switch timer mode?'
                : `End early and log ${confirmAction.minutes} minutes of focus time?`}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setConfirmAction(null)}
                className="px-3 py-1.5 border border-neutral-200 dark:border-neutral-700 rounded text-neutral-700 dark:text-neutral-300"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAction}
                className="px-3 py-1.5 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded font-medium"
              >
                Confirm
              </button>
            </div>
          </div>
        )}

        {/* Quick Toggles & Early Finish */}
        <div className="w-full pt-4 border-t border-neutral-100 dark:border-neutral-800/80 flex flex-wrap items-center justify-center gap-4 text-xs text-neutral-500">
          {(timerIsRunning || timerIsPaused) && timerMode === 'focus' && (
            <button
              onClick={handleRequestFinishEarly}
              className="underline underline-offset-4 hover:text-neutral-950 dark:hover:text-white"
            >
              Finish early &amp; log
            </button>
          )}

          <button
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            className="inline-flex items-center gap-1.5 hover:text-neutral-950 dark:hover:text-white"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{settings.soundEnabled ? 'Sound on' : 'Muted'}</span>
          </button>

          <button
            onClick={handleEnableNotifications}
            className="inline-flex items-center gap-1.5 hover:text-neutral-950 dark:hover:text-white"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {settings.notificationsEnabled && hasNotificationPermission()
                ? 'Notifications on'
                : 'Enable alerts'}
            </span>
          </button>

          <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-neutral-950 dark:hover:text-white">
            <input
              type="checkbox"
              checked={settings.autoStartBreak}
              onChange={(e) => updateSettings({ autoStartBreak: e.target.checked })}
              className="accent-neutral-950 dark:accent-white"
            />
            <span>Auto-start breaks</span>
          </label>

          <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-neutral-950 dark:hover:text-white">
            <input
              type="checkbox"
              checked={settings.autoStartFocus}
              onChange={(e) => updateSettings({ autoStartFocus: e.target.checked })}
              className="accent-neutral-950 dark:accent-white"
            />
            <span>Auto-start next session</span>
          </label>
        </div>
      </div>

      {/* Session Notes & Distraction Logger */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Session Notes
          </h2>
          <textarea
            rows={3}
            value={timerSessionNotes}
            onChange={(e) => setTimerSessionNotes(e.target.value)}
            placeholder="Capture what you are working through or key takeaways..."
            className="w-full p-3 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300 resize-none"
          />
        </div>

        <div className="p-5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Distraction Log ({timerDistractions.length})
            </h2>
            <button
              onClick={() => setIsDistractionModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Log Distraction</span>
            </button>
          </div>
          {timerDistractions.length === 0 ? (
            <p className="text-xs text-neutral-500">
              No interruptions logged during this interval.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {timerDistractions.map((d, i) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between text-xs py-1.5 px-2.5 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded"
                >
                  <span className="truncate">
                    #{i + 1} · {d.note || 'Interruption'}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500 shrink-0 ml-2">
                    {new Date(d.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Distraction Quick Logger Modal */}
      {isDistractionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setIsDistractionModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-5 space-y-4 animate-ff-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Log Distraction
              </h3>
              <button
                onClick={() => setIsDistractionModalOpen(false)}
                className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickDistractions.map((q) => (
                <button
                  key={q}
                  onClick={() => handleAddDistraction(q)}
                  className="px-2.5 py-1.5 text-xs border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-100 dark:hover:bg-neutral-900"
                >
                  {q}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customDistractionNote}
                onChange={(e) => setCustomDistractionNote(e.target.value)}
                placeholder="Custom note..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleAddDistraction(customDistractionNote || 'Interruption');
                  }
                }}
                className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
              <button
                onClick={() => handleAddDistraction(customDistractionNote || 'Interruption')}
                className="px-3.5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
