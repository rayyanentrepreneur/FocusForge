import React, { useMemo, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  Edit2,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Layers,
  Maximize2,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  calculateExamPreparation,
  formatTimeRange,
  getCurrentAndNextClass,
} from '../../utils/academic';
import {
  calculateStudyStreak,
  formatDateKey,
  formatMinutesReadable,
  generateRealInsights,
  getLast7DaysFocusRecords,
  getTodayCompletedSessionCount,
  getTodayFocusMinutes,
} from '../../utils/analytics';
import { calculateQuizAnalytics, getDailyRevisionQueue } from '../../utils/learning';
import { Task } from '../../types';
import { TaskModal } from '../tasks/TaskModal';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface DashboardVisibility {
  priorities: boolean;
  academics: boolean;
  learning: boolean;
  weeklyChart: boolean;
}

const DASHBOARD_VISIBILITY_KEY = 'ff_dashboard_sections_v1';

const DEFAULT_VISIBILITY: DashboardVisibility = {
  priorities: true,
  academics: true,
  learning: true,
  weeklyChart: true,
};

export const DashboardView: React.FC = () => {
  const {
    settings,
    subjects,
    subjectRecords,
    chapters,
    topics,
    assignments,
    timetable,
    exams,
    tasks,
    sessions,
    notes,
    flashcards,
    reviewEvents,
    quizzes,
    quizAttempts,
    studyMaterials,
    recentLearning,
    getPlanForDate,
    addTask,
    addNote,
    toggleTask,
    deleteTask,
    setAssignmentStatus,
    setTopicStatus,
    setActiveTab,
    openSubjectDetail,
    openExamDetail,
    openNoteDetail,
    openDeckDetail,
    openDailyRevision,
    openQuizDetail,
    openMaterialDetail,
    setQuickNewSubjectModalOpen,
    setQuickNewAssignmentModalOpen,
    setQuickNewExamModalOpen,
    setQuickNewTaskModalOpen,
    startTimerForTask,
    timerMode,
    timerIsRunning,
    timerIsPaused,
    timerRemainingMs,
    timerSubject,
    timerLinkedTaskId,
    pomodoroCycle,
    startTimer,
    pauseTimer,
    resumeTimer,
    setFocusModeOpen,
  } = useApp();

  const { showToast } = useToast();
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [visibility, setVisibility] = useState<DashboardVisibility>(() => {
    try {
      const raw = localStorage.getItem(DASHBOARD_VISIBILITY_KEY);
      if (raw) return { ...DEFAULT_VISIBILITY, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
    return DEFAULT_VISIBILITY;
  });

  const toggleSection = (key: keyof DashboardVisibility) => {
    setVisibility((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(DASHBOARD_VISIBILITY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const todayKey = formatDateKey(new Date());
  const todayPlan = getPlanForDate(todayKey);

  const todayMinutes = getTodayFocusMinutes(sessions);
  const todaySessionsCount = getTodayCompletedSessionCount(sessions);
  const goalMinutes = settings.dailyGoalMinutes || 120;
  const goalPercent = Math.min(100, Math.round((todayMinutes / goalMinutes) * 100));

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const remainingTasksCount = tasks.filter((t) => !t.completed).length;
  const { currentStreak } = calculateStudyStreak(sessions);

  const weeklyRecords = useMemo(
    () => getLast7DaysFocusRecords(sessions, goalMinutes),
    [sessions, goalMinutes]
  );

  const realInsights = useMemo(
    () => generateRealInsights(sessions, tasks, goalMinutes),
    [sessions, tasks, goalMinutes]
  );

  const priorityAssignments = useMemo(() => {
    return assignments
      .filter((a) => a.status !== 'submitted')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [assignments]);

  const upcomingExams = useMemo(
    () =>
      exams
        .filter((e) => e.examDate >= todayKey)
        .sort((a, b) => a.examDate.localeCompare(b.examDate)),
    [exams, todayKey]
  );

  const liveClassInfo = useMemo(() => getCurrentAndNextClass(timetable, new Date()), [timetable]);

  const pendingSyllabusTopics = useMemo(
    () => topics.filter((t) => t.status !== 'completed').slice(0, 4),
    [topics]
  );

  const revisionSummary = useMemo(
    () => getDailyRevisionQueue(flashcards, reviewEvents),
    [flashcards, reviewEvents]
  );

  const quizSummary = useMemo(
    () => calculateQuizAnalytics(quizAttempts, quizzes, chapters),
    [quizAttempts, quizzes, chapters]
  );

  const todayTasks = useMemo(() => {
    const relevant = tasks.filter(
      (t) =>
        t.plannedDate === todayKey ||
        t.deadline === todayKey ||
        (!t.completed && t.deadline && t.deadline < todayKey) ||
        (!t.completed && !t.plannedDate && !t.deadline)
    );
    if (relevant.length > 0) return relevant.slice(0, 8);
    return tasks.slice(0, 6);
  }, [tasks, todayKey]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    const name = settings.studentName || 'Student';
    if (hour < 12) return `Good morning, ${name}`;
    if (hour < 18) return `Good afternoon, ${name}`;
    return `Good evening, ${name}`;
  };

  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    addTask({
      title: quickTitle.trim(),
      subject: subjects[0] || 'General Study',
      priority: quickPriority,
      estimatedDuration: settings.focusDurationMinutes || 25,
      plannedDate: todayKey,
    });
    setQuickTitle('');
    showToast({ title: 'Task added for today', variant: 'success' });
  };

  const mins = Math.floor(timerRemainingMs / 60000);
  const secs = Math.floor((timerRemainingMs % 60000) / 1000);
  const timerFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const linkedTask = tasks.find((t) => t.id === timerLinkedTaskId);

  const interval = settings.longBreakInterval || 4;
  const nextScheduledPhase =
    timerMode === 'focus'
      ? pomodoroCycle >= interval
        ? `Long break (${settings.longBreakMinutes}m)`
        : `Short break (${settings.shortBreakMinutes}m)`
      : `Focus session ${pomodoroCycle >= interval && timerMode === 'long_break' ? 1 : pomodoroCycle} (${settings.focusDurationMinutes}m)`;

  const upcomingActivities = todayPlan.activities.filter((a) => !a.completed).slice(0, 3);
  const isFreshWorkspace =
    subjectRecords.length === 0 && tasks.length === 0 && notes.length === 0 && sessions.length === 0;

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8 animate-ff-fade-up">
      {/* Calm Header & Goal Progress */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">
            {formattedDate}
          </div>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            {getGreeting()}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            {realInsights[0] || 'Focus on one meaningful block at a time.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-4 w-full lg:w-auto">
          <div className="w-full sm:w-64 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-neutral-600 dark:text-neutral-400">
                Daily Goal
              </span>
              <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                {formatMinutesReadable(todayMinutes)} / {formatMinutesReadable(goalMinutes)} ({goalPercent}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                style={{ width: `${goalPercent}%` }}
              />
            </div>
          </div>

          <div className="relative self-start sm:self-end">
            <button
              onClick={() => setCustomizeOpen((prev) => !prev)}
              aria-expanded={customizeOpen}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[36px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customize</span>
            </button>

            {customizeOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setCustomizeOpen(false)} />
                <div className="absolute right-0 mt-2 w-60 rounded-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-lg p-3.5 z-40 text-xs space-y-2.5 animate-ff-modal">
                  <div className="font-semibold text-neutral-950 dark:text-white">
                    Dashboard Sections
                  </div>
                  {(
                    [
                      ['priorities', 'Tasks & Focus Session'],
                      ['academics', 'Academic Schedule & Exams'],
                      ['learning', 'Learning Workspace'],
                      ['weeklyChart', 'Weekly Focus Chart'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-2 cursor-pointer py-1 text-neutral-700 dark:text-neutral-300"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={visibility[key]}
                        onChange={() => toggleSection(key)}
                        className="accent-neutral-950 dark:accent-white"
                      />
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Primary Key Metrics Strip (Single Clean Row) */}
      <section aria-label="Today's key metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
          <button
            onClick={() => setActiveTab('timer')}
            className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
          >
            <div className="text-xs text-neutral-500">Focus Today</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {formatMinutesReadable(todayMinutes)}
            </div>
            <div className="text-[11px] text-neutral-500 font-mono mt-1">
              {todaySessionsCount} session{todaySessionsCount === 1 ? '' : 's'}
            </div>
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
          >
            <div className="text-xs text-neutral-500">Open Tasks</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {remainingTasksCount}
            </div>
            <div className="text-[11px] text-neutral-500 font-mono mt-1">
              {completedTasksCount} completed
            </div>
          </button>

          <button
            onClick={openDailyRevision}
            className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
          >
            <div className="text-xs text-neutral-500">Cards Due</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {revisionSummary.totalDueCount}
            </div>
            <div className="text-[11px] text-neutral-500 font-mono mt-1">
              {revisionSummary.masteredCards.length}/{flashcards.length} mastered
            </div>
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
          >
            <div className="text-xs text-neutral-500">Study Streak</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {currentStreak} <span className="text-xs font-normal text-neutral-500">days</span>
            </div>
            <div className="text-[11px] text-neutral-500 font-mono mt-1">
              {upcomingExams.length} upcoming exam{upcomingExams.length === 1 ? '' : 's'}
            </div>
          </button>
        </div>
      </section>

      {/* First-Run Onboarding Card for Empty Workspace */}
      {isFreshWorkspace && (
        <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50/70 dark:bg-[#111111] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Set up your study workspace
            </h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Start by adding your courses, creating your first task, or writing structured notes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setQuickNewSubjectModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Subject</span>
            </button>
            <button
              onClick={() => setQuickNewTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 rounded-md min-h-[38px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
            <button
              onClick={() => {
                const created = addNote({ title: 'Course Notes' });
                openNoteDetail(created.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 rounded-md min-h-[38px]"
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>Write Note</span>
            </button>
          </div>
        </section>
      )}

      {/* Priority Grid: Today's Priorities (Left) + Focus & Schedule (Right) */}
      {(visibility.priorities || visibility.academics) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Daily Tasks & Deadlines */}
          <div className="lg:col-span-7 space-y-8">
            {visibility.priorities && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                      Today&apos;s Priorities
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Add, complete, edit, or launch a focus sprint on any task.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('tasks')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  >
                    <span>All tasks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Inline Quick Add Form */}
                <form onSubmit={handleQuickAdd} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={quickTitle}
                    onChange={(e) => setQuickTitle(e.target.value)}
                    placeholder="Add a task for today..."
                    className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                  />
                  <div className="flex gap-2">
                    <select
                      value={quickPriority}
                      onChange={(e) => setQuickPriority(e.target.value as 'low' | 'medium' | 'high')}
                      className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 focus:outline-none"
                      aria-label="Priority"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md transition-colors whitespace-nowrap min-h-[42px]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </form>

                {/* Task List */}
                <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                  {todayTasks.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500">
                      No tasks scheduled for today. Use the input above to add one.
                    </div>
                  ) : (
                    todayTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3.5 sm:px-4 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <button
                            onClick={() => toggleTask(task.id)}
                            aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              task.completed
                                ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                                : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-950 dark:hover:border-neutral-300'
                            }`}
                          >
                            {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm font-medium truncate ${
                                task.completed
                                  ? 'line-through text-neutral-400'
                                  : 'text-neutral-950 dark:text-white'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span>{task.subject}</span>
                              {task.taskType === 'assignment' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Assignment</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span className="capitalize font-medium text-neutral-700 dark:text-neutral-300">
                                {task.priority}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{task.estimatedDuration}m</span>
                              {task.deadline && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">Due {task.deadline}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!task.completed && (
                            <button
                              onClick={() => startTimerForTask(task)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                              title="Focus on this task"
                            >
                              <Play className="w-3 h-3" />
                              <span className="hidden sm:inline">Focus</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setEditingTask(task);
                              setEditModalOpen(true);
                            }}
                            className="p-2 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded"
                            aria-label="Edit task"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setTaskToDelete(task)}
                            className="p-2 text-neutral-400 hover:text-neutral-900 dark:hover:text-white rounded"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            )}

            {visibility.academics && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                      Academic Priorities
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Upcoming assignments and pending syllabus topics.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setQuickNewSubjectModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-50 dark:hover:bg-neutral-900"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Subject</span>
                    </button>
                    <button
                      onClick={() => setQuickNewAssignmentModalOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-50 dark:hover:bg-neutral-900"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Assignment</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Assignment Deadlines */}
                  <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                        <FileText className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Assignment Deadlines</span>
                      </div>
                      <button
                        onClick={() => setActiveTab('assignments')}
                        className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                      >
                        All ({assignments.filter((a) => a.status !== 'submitted').length})
                      </button>
                    </div>

                    {priorityAssignments.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-3">
                        No pending assignments.
                      </p>
                    ) : (
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {priorityAssignments.map((a) => {
                          const isOverdue = a.dueDate < todayKey;
                          const isDueToday = a.dueDate === todayKey;
                          return (
                            <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-neutral-950 dark:text-white truncate">
                                  {a.title}
                                </div>
                                <div className="text-[11px] text-neutral-500 font-mono truncate">
                                  {a.subjectName} ·{' '}
                                  {isOverdue ? `Overdue (${a.dueDate})` : isDueToday ? 'Due Today' : `Due ${a.dueDate}`}
                                </div>
                              </div>
                              <button
                                onClick={() => {
                                  setAssignmentStatus(a.id, 'submitted');
                                  showToast({ title: 'Assignment marked submitted', variant: 'success' });
                                }}
                                className="px-2.5 py-1 text-[11px] border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 shrink-0"
                              >
                                Done
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Pending Syllabus Topics */}
                  <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                        <BookOpen className="w-3.5 h-3.5 text-neutral-500" />
                        <span>Syllabus Topics</span>
                      </div>
                      <button
                        onClick={() => setActiveTab('syllabus')}
                        className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                      >
                        Syllabus
                      </button>
                    </div>

                    {pendingSyllabusTopics.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-3">
                        {topics.length === 0
                          ? 'Add syllabus topics inside Syllabus Tracker to monitor chapter progress.'
                          : 'All syllabus topics completed.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                        {pendingSyllabusTopics.map((tp) => {
                          const subj = subjectRecords.find((s) => s.id === tp.subjectId);
                          return (
                            <div key={tp.id} className="py-2.5 flex items-center justify-between gap-2">
                              <button
                                onClick={() => subj && openSubjectDetail(subj.id)}
                                className="min-w-0 text-left flex-1"
                              >
                                <div className="text-xs font-medium text-neutral-950 dark:text-white truncate">
                                  {tp.title}
                                </div>
                                <div className="text-[11px] text-neutral-500 capitalize">
                                  {subj?.name || 'Subject'} · {tp.status.replace('_', ' ')}
                                </div>
                              </button>
                              <button
                                onClick={() => {
                                  setTopicStatus(tp.id, 'completed');
                                  showToast({ title: 'Topic completed', variant: 'success' });
                                }}
                                className="px-2.5 py-1 text-[11px] border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 shrink-0"
                              >
                                Complete
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* Right Column: Active Focus Entry Point + Schedule & Exams */}
          <div className="lg:col-span-5 space-y-6">
            {visibility.priorities && (
              <section className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50 dark:bg-[#111111] space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-neutral-500">
                    {timerMode === 'focus'
                      ? 'Focus Session'
                      : timerMode === 'short_break'
                      ? 'Short Break'
                      : 'Long Break'}
                  </span>
                  <button
                    onClick={() => setFocusModeOpen(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Focus Mode</span>
                  </button>
                </div>

                <div className="py-1">
                  <div className="text-5xl sm:text-6xl font-semibold font-mono tabular-nums tracking-tight text-neutral-950 dark:text-white">
                    {timerFormatted}
                  </div>
                  <div className="text-xs text-neutral-600 dark:text-neutral-400 mt-2 truncate">
                    {linkedTask ? `Task: ${linkedTask.title}` : `Subject: ${timerSubject}`}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {!timerIsRunning || timerIsPaused ? (
                    <button
                      onClick={timerIsPaused ? resumeTimer : startTimer}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md transition-colors min-h-[44px]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{timerIsPaused ? 'Resume Focus' : 'Start Focus'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={pauseTimer}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white rounded-md transition-colors min-h-[44px]"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                  )}

                  <button
                    onClick={() => setActiveTab('timer')}
                    className="px-4 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 rounded-md transition-colors min-h-[44px]"
                  >
                    Open Timer
                  </button>
                </div>

                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
                  <span>Next up</span>
                  <span className="font-mono text-neutral-800 dark:text-neutral-300">
                    {nextScheduledPhase}
                  </span>
                </div>
              </section>
            )}

            {visibility.academics && (
              <>
                {/* Today's Classes */}
                <section className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-neutral-600 dark:text-neutral-400" />
                      <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                        Today&apos;s Classes
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveTab('timetable')}
                      className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                    >
                      Timetable
                    </button>
                  </div>

                  {liveClassInfo.todayClasses.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No classes scheduled on today&apos;s timetable.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {liveClassInfo.todayClasses.map((cls) => {
                        const isCurrent = liveClassInfo.currentClass?.id === cls.id;
                        const isNext = liveClassInfo.nextClass?.id === cls.id;
                        return (
                          <div key={cls.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                            <div className="min-w-0">
                              <button
                                onClick={() => openSubjectDetail(cls.subjectId)}
                                className="font-medium text-neutral-950 dark:text-white hover:underline underline-offset-4 truncate block text-left"
                              >
                                {cls.subjectName}
                              </button>
                              <div className="text-neutral-500 font-mono mt-0.5">
                                {formatTimeRange(cls.startTime, cls.endTime)}
                                {cls.location ? ` · ${cls.location}` : ''}
                              </div>
                            </div>
                            {(isCurrent || isNext) && (
                              <span className="text-[11px] font-mono font-semibold text-neutral-950 dark:text-white shrink-0">
                                {isCurrent ? 'Now' : 'Next'}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Upcoming Exams Readiness */}
                <section className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-neutral-600 dark:text-neutral-400" />
                      <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                        Upcoming Exams
                      </h2>
                    </div>
                    <button
                      onClick={() => setQuickNewExamModalOpen(true)}
                      className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                    >
                      + Add Exam
                    </button>
                  </div>

                  {upcomingExams.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No upcoming exams scheduled.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {upcomingExams.slice(0, 3).map((ex) => {
                        const prep = calculateExamPreparation(ex, chapters, topics);
                        return (
                          <button
                            key={ex.id}
                            onClick={() => openExamDetail(ex.id)}
                            className="w-full py-2.5 flex items-center justify-between gap-3 text-left text-xs hover:opacity-80"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-neutral-950 dark:text-white truncate">
                                {ex.title}
                              </div>
                              <div className="text-neutral-500 font-mono mt-0.5">
                                {ex.subjectName} · {prep.countdownLabel}
                              </div>
                            </div>
                            <div className="text-right shrink-0 font-mono">
                              <div className="font-semibold text-neutral-950 dark:text-white">
                                {prep.readinessPercentage}%
                              </div>
                              <div className="text-[11px] text-neutral-500">ready</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Today's Study Plan */}
                <section className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-neutral-600 dark:text-neutral-400" />
                      <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                        Today&apos;s Study Plan
                      </h2>
                    </div>
                    <button
                      onClick={() => setActiveTab('planner')}
                      className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                    >
                      Open Planner
                    </button>
                  </div>

                  {upcomingActivities.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No study blocks scheduled for today yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {upcomingActivities.map((act) => (
                        <div key={act.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <div className="font-medium text-neutral-950 dark:text-white truncate">
                              {act.title}
                            </div>
                            <div className="text-neutral-500 font-mono mt-0.5">
                              {act.startTime} · {act.durationMinutes}m · {act.subject}
                            </div>
                          </div>
                          <button
                            onClick={() => setActiveTab('planner')}
                            className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white shrink-0"
                          >
                            View
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {/* Learning Activity Strip */}
      {visibility.learning && (
        <section aria-label="Learning workspace overview" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                Learning Activity
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Jump back into notes, spaced repetition flashcards, quizzes, and materials.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  const created = addNote({ title: 'Untitled Note' });
                  openNoteDetail(created.id);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[36px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Note</span>
              </button>
              <button
                onClick={openDailyRevision}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[36px]"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {revisionSummary.totalDueCount > 0
                    ? `Start Revision (${revisionSummary.totalDueCount})`
                    : 'Study Flashcards'}
                </span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
            <button
              onClick={() => setActiveTab('notes')}
              className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
            >
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5" />
                <span>Notes</span>
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {notes.length}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                {notes.filter((n) => n.pinned).length} pinned
              </div>
            </button>

            <button
              onClick={openDailyRevision}
              className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
            >
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>Revision Due</span>
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {revisionSummary.totalDueCount}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                {revisionSummary.masteredCards.length} / {flashcards.length} mastered
              </div>
            </button>

            <button
              onClick={() => setActiveTab('quizzes')}
              className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
            >
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Quiz Average</span>
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {quizSummary.totalAttempts > 0 ? `${quizSummary.averagePercentage}%` : '—'}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                {quizSummary.totalAttempts > 0
                  ? `${quizSummary.totalAttempts} attempt${quizSummary.totalAttempts === 1 ? '' : 's'}`
                  : `${quizzes.length} available`}
              </div>
            </button>

            <button
              onClick={() => setActiveTab('materials')}
              className="p-4 sm:p-5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
            >
              <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Study Materials</span>
              </div>
              <div className="text-xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {studyMaterials.length}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                {studyMaterials.filter((m) => m.pinned).length} pinned
              </div>
            </button>
          </div>

          {recentLearning.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {recentLearning.slice(0, 4).map((entry) => {
                const subj = entry.subjectId
                  ? subjectRecords.find((s) => s.id === entry.subjectId)
                  : undefined;
                const handleOpen = () => {
                  if (entry.resourceType === 'note') openNoteDetail(entry.resourceId);
                  else if (entry.resourceType === 'deck') openDeckDetail(entry.resourceId);
                  else if (entry.resourceType === 'quiz') openQuizDetail(entry.resourceId);
                  else openMaterialDetail(entry.resourceId);
                };
                return (
                  <button
                    key={`${entry.resourceType}-${entry.resourceId}`}
                    onClick={handleOpen}
                    className="p-3.5 text-left border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
                  >
                    <div className="text-[10px] font-mono uppercase text-neutral-500">
                      {entry.resourceType}
                      {subj ? ` · ${subj.name}` : ''}
                    </div>
                    <div className="text-xs font-medium text-neutral-950 dark:text-white truncate mt-0.5">
                      {entry.title}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Weekly Progress Chart */}
      {visibility.weeklyChart && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-neutral-950 dark:text-white">
                Weekly Progress
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Recorded focus minutes across the past 7 days.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            >
              <span>Full analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111]">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyRecords} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis
                    dataKey="dayLabel"
                    tick={{ fill: '#737373', fontSize: 11 }}
                    axisLine={{ stroke: '#E5E5E5' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#737373', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(115, 115, 115, 0.08)' }}
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="p-2.5 bg-neutral-950 text-white rounded-md border border-neutral-800 text-xs">
                            <div className="font-semibold">
                              {data.dayLabel} · {data.date}
                            </div>
                            <div className="font-mono tabular-nums mt-1">
                              {formatMinutesReadable(data.minutes)} · {data.sessionsCount} session
                              {data.sessionsCount === 1 ? '' : 's'}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="minutes" fill="#171717" className="dark:fill-neutral-100" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      <TaskModal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setEditingTask(null);
        }}
        taskToEdit={editingTask}
      />

      <ConfirmDialog
        isOpen={Boolean(taskToDelete)}
        title="Delete Task"
        description={
          taskToDelete
            ? `Delete "${taskToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (taskToDelete) {
            deleteTask(taskToDelete.id);
            showToast({ title: 'Task deleted' });
          }
          setTaskToDelete(null);
        }}
        onCancel={() => setTaskToDelete(null)}
      />
    </div>
  );
};
