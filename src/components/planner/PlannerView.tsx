import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { PlannedActivity } from '../../types';
import {
  formatDateKey,
  formatMinutesReadable,
  getFocusMinutesForDate,
} from '../../utils/analytics';
import { formatTimeRange, getClassesForDate } from '../../utils/academic';
import { ConfirmDialog } from '../common/ConfirmDialog';

type PlannerMode = 'daily' | 'weekly' | 'monthly';

export const PlannerView: React.FC = () => {
  const {
    tasks,
    sessions,
    subjects,
    timetable,
    assignments,
    exams,
    settings,
    getPlanForDate,
    addPlannedActivity,
    updatePlannedActivity,
    togglePlannedActivity,
    deletePlannedActivity,
    updateDailyPlanMeta,
    assignTaskToDate,
    toggleTask,
    startTimerForTask,
    openExamDetail,
    setActiveTab,
  } = useApp();

  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<PlannerMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(() => formatDateKey(new Date()));

  // Daily Add Block form state
  const [blockTitle, setBlockTitle] = useState('');
  const [blockSubject, setBlockSubject] = useState(subjects[0] || 'General Study');
  const [blockStartTime, setBlockStartTime] = useState('09:00');
  const [blockDuration, setBlockDuration] = useState(45);
  const [blockTaskId, setBlockTaskId] = useState('');
  const [blockError, setBlockError] = useState('');

  // Edit Block Modal state
  const [editingActivity, setEditingActivity] = useState<PlannedActivity | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editStartTime, setEditStartTime] = useState('09:00');
  const [editDuration, setEditDuration] = useState(45);
  const [editError, setEditError] = useState('');

  // Confirm delete state
  const [activityToDelete, setActivityToDelete] = useState<PlannedActivity | null>(null);

  // Editable daily goal & notes
  const activePlan = getPlanForDate(selectedDate);
  const [goalDraft, setGoalDraft] = useState<number>(activePlan.goalMinutes);
  const [notesDraft, setNotesDraft] = useState<string>(activePlan.notes || '');

  useEffect(() => {
    setGoalDraft(activePlan.goalMinutes);
    setNotesDraft(activePlan.notes || '');
  }, [activePlan.date, activePlan.goalMinutes, activePlan.notes]);

  useEffect(() => {
    if (!editingActivity) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setEditingActivity(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editingActivity]);

  const selectDate = (dateKey: string) => {
    setSelectedDate(dateKey);
  };

  const shiftSelectedDate = (days: number) => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + days);
    selectDate(formatDateKey(d));
  };

  const handleAddBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim()) {
      setBlockError('Enter a title for this study block.');
      return;
    }
    const dur = Number(blockDuration);
    if (!Number.isFinite(dur) || dur < 5 || dur > 720) {
      setBlockError('Duration must be between 5 and 720 minutes.');
      return;
    }
    setBlockError('');
    addPlannedActivity(selectedDate, {
      title: blockTitle.trim(),
      subject: blockSubject,
      startTime: blockStartTime,
      durationMinutes: Math.round(dur),
      taskId: blockTaskId || undefined,
      completed: false,
    });
    setBlockTitle('');
    setBlockTaskId('');
    showToast({ title: 'Study block scheduled', variant: 'success' });
  };

  const openEditActivity = (act: PlannedActivity) => {
    setEditingActivity(act);
    setEditTitle(act.title);
    setEditSubject(act.subject);
    setEditStartTime(act.startTime);
    setEditDuration(act.durationMinutes);
    setEditError('');
  };

  const handleSaveEditActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingActivity) return;
    if (!editTitle.trim()) {
      setEditError('Enter a block title.');
      return;
    }
    const dur = Number(editDuration);
    if (!Number.isFinite(dur) || dur < 5 || dur > 720) {
      setEditError('Duration must be between 5 and 720 minutes.');
      return;
    }
    updatePlannedActivity(selectedDate, {
      ...editingActivity,
      title: editTitle.trim(),
      subject: editSubject || 'General Study',
      startTime: editStartTime,
      durationMinutes: Math.round(dur),
    });
    setEditingActivity(null);
    showToast({ title: 'Study block updated', variant: 'success' });
  };

  const handleSaveMeta = () => {
    const goal = Math.max(15, Math.min(720, Number(goalDraft) || settings.dailyGoalMinutes));
    updateDailyPlanMeta(selectedDate, goal, notesDraft);
    showToast({ title: 'Day settings saved', variant: 'success' });
  };

  // Planned vs actual for selectedDate
  const actualMinutes = getFocusMinutesForDate(sessions, selectedDate);
  const plannedMinutes = activePlan.activities.reduce((sum, a) => sum + a.durationMinutes, 0);
  const assignedTasks = tasks.filter(
    (t) => t.plannedDate === selectedDate || t.deadline === selectedDate
  );
  const unassignedPendingTasks = tasks.filter(
    (t) => !t.completed && t.plannedDate !== selectedDate
  );

  const dayClasses = useMemo(
    () => getClassesForDate(new Date(selectedDate + 'T12:00:00'), timetable),
    [selectedDate, timetable]
  );
  const dayAssignments = useMemo(
    () => assignments.filter((a) => a.dueDate === selectedDate),
    [assignments, selectedDate]
  );
  const dayExams = useMemo(
    () => exams.filter((e) => e.examDate === selectedDate),
    [exams, selectedDate]
  );

  // Weekly dates around selectedDate (Monday to Sunday)
  const weekDays = useMemo(() => {
    const anchor = new Date(selectedDate + 'T12:00:00');
    const day = anchor.getDay();
    const diffToMon = day === 0 ? 6 : day - 1;
    const monday = new Date(anchor);
    monday.setDate(anchor.getDate() - diffToMon);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = formatDateKey(d);
      const plan = getPlanForDate(key);
      const actual = getFocusMinutesForDate(sessions, key);
      const planned = plan.activities.reduce((s, a) => s + a.durationMinutes, 0);
      const dayTasks = tasks.filter((t) => t.plannedDate === key || t.deadline === key);
      return {
        dateKey: key,
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString(undefined, { month: 'short' }),
        plan,
        actual,
        planned,
        dayTasks,
      };
    });
  }, [selectedDate, getPlanForDate, sessions, tasks]);

  // Monthly grid around selectedDate
  const monthGrid = useMemo(() => {
    const anchor = new Date(selectedDate + 'T12:00:00');
    const year = anchor.getFullYear();
    const month = anchor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: {
      dateKey: string | null;
      dayNum?: number;
      actual?: number;
      plannedCount?: number;
      tasksCount?: number;
    }[] = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const key = formatDateKey(d);
      const p = getPlanForDate(key);
      const actual = getFocusMinutesForDate(sessions, key);
      const tasksCount = tasks.filter((t) => t.plannedDate === key || t.deadline === key).length;
      cells.push({
        dateKey: key,
        dayNum: day,
        actual,
        plannedCount: p.activities.length,
        tasksCount,
      });
    }

    return {
      monthLabel: anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      cells,
    };
  }, [selectedDate, getPlanForDate, sessions, tasks]);

  const todayKey = formatDateKey(new Date());
  const selectedDateReadable = new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8 animate-ff-fade-up">
      {/* Header & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Study Planner
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Schedule study sessions, assign tasks to dates, and compare planned vs actual focus time.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md self-start">
          {(['daily', 'weekly', 'monthly'] as PlannerMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-3.5 py-1.5 text-xs font-medium capitalize rounded transition-colors ${
                viewMode === mode
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Date Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftSelectedDate(viewMode === 'monthly' ? -30 : viewMode === 'weekly' ? -7 : -1)}
            className="p-2 border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
            aria-label="Previous period"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-semibold text-neutral-950 dark:text-white px-2">
            {viewMode === 'monthly' ? monthGrid.monthLabel : selectedDateReadable}
          </span>
          <button
            onClick={() => shiftSelectedDate(viewMode === 'monthly' ? 30 : viewMode === 'weekly' ? 7 : 1)}
            className="p-2 border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
            aria-label="Next period"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && selectDate(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          />
          {selectedDate !== todayKey && (
            <button
              onClick={() => selectDate(todayKey)}
              className="px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* DAILY VIEW */}
      {viewMode === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Schedule Blocks */}
          <div className="lg:col-span-7 space-y-6">
            {/* Planned vs Actual Summary */}
            <div className="grid grid-cols-3 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
              <div className="p-4">
                <div className="text-xs text-neutral-500">Daily Goal</div>
                <div className="text-xl font-semibold font-mono tabular-nums mt-1">
                  {formatMinutesReadable(activePlan.goalMinutes)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-neutral-500">Planned</div>
                <div className="text-xl font-semibold font-mono tabular-nums mt-1">
                  {formatMinutesReadable(plannedMinutes)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-neutral-500">Actual Focus</div>
                <div className="text-xl font-semibold font-mono tabular-nums mt-1">
                  {formatMinutesReadable(actualMinutes)}
                </div>
              </div>
            </div>

            {/* Add Study Session Form */}
            <form
              onSubmit={handleAddBlock}
              className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50 dark:bg-[#111111] space-y-3"
            >
              <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                Schedule Study Block
              </div>
              {blockError && (
                <div className="p-2 rounded border border-neutral-900 dark:border-neutral-200 bg-white dark:bg-neutral-950 text-xs">
                  {blockError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={blockTitle}
                  onChange={(e) => {
                    setBlockTitle(e.target.value);
                    if (blockError) setBlockError('');
                  }}
                  placeholder="Session title (e.g. Organic Chemistry Ch. 4)"
                  className="sm:col-span-2 px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
                <select
                  value={blockSubject}
                  onChange={(e) => setBlockSubject(e.target.value)}
                  className="px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={blockStartTime}
                    onChange={(e) => setBlockStartTime(e.target.value)}
                    className="flex-1 px-2.5 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                  <input
                    type="number"
                    min={5}
                    max={720}
                    value={blockDuration}
                    onChange={(e) => setBlockDuration(Number(e.target.value))}
                    className="w-20 px-2.5 py-2 text-xs font-mono text-center bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                    aria-label="Duration in minutes"
                  />
                  <span className="self-center text-xs text-neutral-500">m</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <select
                  value={blockTaskId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setBlockTaskId(id);
                    const t = tasks.find((item) => item.id === id);
                    if (t && !blockTitle.trim()) {
                      setBlockTitle(t.title);
                      setBlockSubject(t.subject);
                      setBlockDuration(t.estimatedDuration);
                    }
                  }}
                  className="px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  <option value="">Link an existing task (optional)</option>
                  {tasks
                    .filter((t) => !t.completed)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[38px]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Block</span>
                </button>
              </div>
            </form>

            {/* Scheduled Activities List */}
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
              {activePlan.activities.length === 0 ? (
                <div className="p-8 text-center text-xs text-neutral-500">
                  No blocks scheduled for {selectedDate}. Add one above to plan your day.
                </div>
              ) : (
                activePlan.activities.map((act) => {
                  const linked = act.taskId ? tasks.find((t) => t.id === act.taskId) : undefined;
                  return (
                    <div
                      key={act.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <button
                          onClick={() => togglePlannedActivity(selectedDate, act.id)}
                          aria-label={act.completed ? 'Mark planned block incomplete' : 'Mark planned block complete'}
                          className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                            act.completed
                              ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                              : 'border-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {act.completed && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              act.completed
                                ? 'line-through text-neutral-400'
                                : 'text-neutral-950 dark:text-white'
                            }`}
                          >
                            {act.title}
                          </div>
                          <div className="text-xs text-neutral-500 font-mono mt-0.5">
                            {act.startTime} · {act.durationMinutes}m · {act.subject}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {linked && !act.completed && (
                          <button
                            onClick={() => startTimerForTask(linked)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                          >
                            <Play className="w-3 h-3" />
                            <span>Start</span>
                          </button>
                        )}
                        <button
                          onClick={() => openEditActivity(act)}
                          className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                          aria-label="Edit study block"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setActivityToDelete(act)}
                          className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                          aria-label="Delete study block"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Day Goal/Notes + Tasks Assigned to This Date */}
          <div className="lg:col-span-5 space-y-6">
            <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Daily Goal &amp; Plan Notes
              </h2>
              <div>
                <label className="block text-xs text-neutral-500 mb-1">
                  Target Focus Minutes for {selectedDate}
                </label>
                <input
                  type="number"
                  min={15}
                  max={720}
                  step={15}
                  value={goalDraft}
                  onChange={(e) => setGoalDraft(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 mb-1">
                  Study Objectives / Notes
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Key chapters or milestones for this day..."
                  className="w-full p-3 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveMeta}
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Save Day Settings
                </button>
              </div>
            </div>

            <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Assigned Tasks ({assignedTasks.length})
                </h2>
              </div>

              {assignedTasks.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  No tasks assigned to {selectedDate}.
                </p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {assignedTasks.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <button
                        onClick={() => toggleTask(t.id)}
                        className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            t.completed
                              ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                              : 'border-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {t.completed && <Check className="w-3 h-3" />}
                        </span>
                        <span className={`truncate ${t.completed ? 'line-through text-neutral-400' : ''}`}>
                          {t.title}
                        </span>
                      </button>
                      {t.plannedDate === selectedDate && (
                        <button
                          onClick={() => assignTaskToDate(t.id, undefined)}
                          className="text-[11px] text-neutral-400 hover:text-neutral-900 dark:hover:text-white shrink-0"
                        >
                          Unassign
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {unassignedPendingTasks.length > 0 && (
                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800">
                  <label className="block text-[11px] text-neutral-500 mb-1.5">
                    Assign an existing task to {selectedDate}
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        assignTaskToDate(e.target.value, selectedDate);
                        showToast({ title: `Task assigned to ${selectedDate}`, variant: 'success' });
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">Select task to assign...</option>
                    {unassignedPendingTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.estimatedDuration}m)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {(dayClasses.length > 0 || dayAssignments.length > 0 || dayExams.length > 0) && (
              <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                    Academic Schedule ({selectedDate})
                  </h2>
                  <button
                    onClick={() => setActiveTab('timetable')}
                    className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                  >
                    Timetable
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  {dayClasses.map((cls) => (
                    <div key={cls.id} className="flex justify-between gap-2 text-neutral-700 dark:text-neutral-300">
                      <span className="truncate font-medium">Class: {cls.subjectName}</span>
                      <span className="font-mono text-neutral-500 shrink-0">
                        {formatTimeRange(cls.startTime, cls.endTime)}
                      </span>
                    </div>
                  ))}
                  {dayAssignments.map((a) => (
                    <div key={a.id} className="flex justify-between gap-2 text-neutral-700 dark:text-neutral-300">
                      <span className="truncate">Due: {a.title}</span>
                      <span className="font-mono text-neutral-500 shrink-0 capitalize">
                        {a.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                  {dayExams.map((ex) => (
                    <button
                      key={ex.id}
                      onClick={() => openExamDetail(ex.id)}
                      className="w-full flex justify-between gap-2 text-left font-semibold text-neutral-950 dark:text-white hover:underline underline-offset-4"
                    >
                      <span className="truncate">Exam: {ex.title}</span>
                      <span className="font-mono text-neutral-500 shrink-0">
                        {ex.startTime || 'Scheduled'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WEEKLY CALENDAR VIEW */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const isSelected = day.dateKey === selectedDate;
            const isToday = day.dateKey === todayKey;
            return (
              <div
                key={day.dateKey}
                className={`p-4 rounded-lg border flex flex-col justify-between gap-4 transition-colors ${
                  isSelected
                    ? 'border-neutral-950 dark:border-white bg-neutral-50 dark:bg-neutral-900'
                    : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111]'
                }`}
              >
                <div className="space-y-3">
                  <button
                    onClick={() => {
                      selectDate(day.dateKey);
                      setViewMode('daily');
                    }}
                    className="w-full text-left flex items-baseline justify-between border-b border-neutral-100 dark:border-neutral-800 pb-2"
                  >
                    <div>
                      <div className="text-xs text-neutral-500">{day.label}</div>
                      <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                        {day.dayNum} <span className="text-xs font-sans font-normal text-neutral-500">{day.monthShort}</span>
                      </div>
                    </div>
                    {isToday && (
                      <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
                        Today
                      </span>
                    )}
                  </button>

                  <div className="space-y-1.5">
                    {day.plan.activities.length === 0 && day.dayTasks.length === 0 ? (
                      <p className="text-[11px] text-neutral-400">No items planned</p>
                    ) : (
                      <>
                        {day.plan.activities.map((a) => (
                          <div
                            key={a.id}
                            className="text-xs px-2 py-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950"
                          >
                            <div className={`truncate font-medium ${a.completed ? 'line-through text-neutral-400' : ''}`}>
                              {a.title}
                            </div>
                            <div className="text-[10px] font-mono text-neutral-500">
                              {a.startTime} · {a.durationMinutes}m
                            </div>
                          </div>
                        ))}
                        {day.dayTasks.map((t) => (
                          <div
                            key={t.id}
                            className="text-xs px-2 py-1.5 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111]"
                          >
                            <div className={`truncate ${t.completed ? 'line-through text-neutral-400' : ''}`}>
                              {t.title}
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 text-[11px] font-mono text-neutral-500 flex justify-between">
                  <span>Plan {formatMinutesReadable(day.planned)}</span>
                  <span>Done {formatMinutesReadable(day.actual)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MONTHLY OVERVIEW */}
      {viewMode === 'monthly' && (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-neutral-200 dark:border-neutral-800 text-center py-2 text-[11px] font-medium text-neutral-500">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-neutral-200 dark:divide-neutral-800">
            {monthGrid.cells.map((cell, idx) => {
              if (!cell.dateKey) {
                return <div key={`empty-${idx}`} className="min-h-[84px] sm:min-h-[104px] bg-neutral-50/50 dark:bg-neutral-950/50" />;
              }
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDate;
              return (
                <button
                  key={cell.dateKey}
                  onClick={() => {
                    selectDate(cell.dateKey!);
                    setViewMode('daily');
                  }}
                  className={`min-h-[84px] sm:min-h-[104px] p-2 sm:p-3 text-left flex flex-col justify-between transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-900 ${
                    isSelected ? 'bg-neutral-100 dark:bg-neutral-900' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-mono ${
                        isToday
                          ? 'px-1.5 py-0.5 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded font-semibold'
                          : 'text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                  </div>

                  <div className="space-y-0.5 text-[10px] font-mono text-neutral-500">
                    {(cell.actual || 0) > 0 && (
                      <div className="text-neutral-950 dark:text-white font-semibold truncate">
                        {formatMinutesReadable(cell.actual || 0)}
                      </div>
                    )}
                    {((cell.plannedCount || 0) > 0 || (cell.tasksCount || 0) > 0) && (
                      <div className="truncate">
                        {(cell.plannedCount || 0) + (cell.tasksCount || 0)} planned
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Study Block Modal */}
      {editingActivity && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setEditingActivity(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit study block"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-xl animate-ff-modal"
          >
            <div className="px-5 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Edit Study Block
              </h2>
              <button
                onClick={() => setEditingActivity(null)}
                aria-label="Close"
                className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditActivity} className="p-5 space-y-4">
              {editError && (
                <div className="p-2.5 rounded border border-neutral-900 dark:border-neutral-200 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => {
                    setEditTitle(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Category / Subject
                </label>
                <select
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={editStartTime}
                    onChange={(e) => setEditStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={720}
                    value={editDuration}
                    onChange={(e) => {
                      setEditDuration(Number(e.target.value));
                      if (editError) setEditError('');
                    }}
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingActivity(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(activityToDelete)}
        title="Delete Study Block"
        description={
          activityToDelete
            ? `Remove "${activityToDelete.title}" from ${selectedDate}?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (activityToDelete) {
            deletePlannedActivity(selectedDate, activityToDelete.id);
            showToast({ title: 'Study block removed' });
          }
          setActivityToDelete(null);
        }}
        onCancel={() => setActivityToDelete(null)}
      />
    </div>
  );
};
