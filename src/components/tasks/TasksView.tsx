import React, { useState, useMemo } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Play,
  Plus,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { Task, TaskFilter, TaskSort } from '../../types';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { TaskModal } from './TaskModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { formatDateKey } from '../../utils/analytics';

export const TasksView: React.FC = () => {
  const {
    tasks,
    subjects,
    toggleTask,
    updateTask,
    toggleSubtask,
    deleteTask,
    startTimerForTask,
  } = useApp();

  const { showToast } = useToast();
  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [sortBy, setSortBy] = useState<TaskSort>('priority');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});

  const todayKey = formatDateKey(new Date());

  const filteredTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = task.title.toLowerCase().includes(q);
          const matchSub = task.subject.toLowerCase().includes(q);
          const matchDesc = task.description?.toLowerCase().includes(q);
          if (!matchTitle && !matchSub && !matchDesc) return false;
        }

        if (activeFilter === 'today') {
          const isDueToday = task.deadline === todayKey || task.plannedDate === todayKey;
          if (!isDueToday || task.completed) return false;
        } else if (activeFilter === 'upcoming') {
          const targetDate = task.plannedDate || task.deadline;
          if (!targetDate || targetDate <= todayKey || task.completed) return false;
        } else if (activeFilter === 'completed') {
          if (!task.completed) return false;
        } else if (activeFilter === 'pending') {
          if (task.completed) return false;
        } else if (activeFilter === 'high_priority') {
          if (task.priority !== 'high' || task.completed) return false;
        }

        if (selectedSubject !== 'all' && task.subject !== selectedSubject) return false;

        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortBy === 'priority') {
          const weights = { high: 3, medium: 2, low: 1 };
          return weights[b.priority] - weights[a.priority];
        }
        if (sortBy === 'deadline') {
          const ad = a.deadline || a.plannedDate;
          const bd = b.deadline || b.plannedDate;
          if (!ad) return 1;
          if (!bd) return -1;
          return ad.localeCompare(bd);
        }
        if (sortBy === 'duration') {
          return b.estimatedDuration - a.estimatedDuration;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [tasks, activeFilter, selectedSubject, sortBy, searchQuery, todayKey]);

  const totalTasks = tasks.length;
  const completedCount = tasks.filter((t) => t.completed).length;
  const completionPercentage = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  const selectedVisibleTasks = filteredTasks.filter((t) => selectedIds[t.id]);
  const selectedCount = selectedVisibleTasks.length;
  const allVisibleSelected = filteredTasks.length > 0 && selectedCount === filteredTasks.length;

  const toggleExpand = (id: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      filteredTasks.forEach((t) => {
        next[t.id] = true;
      });
      setSelectedIds(next);
    }
  };

  const handleBulkComplete = (complete: boolean) => {
    let changed = 0;
    selectedVisibleTasks.forEach((t) => {
      if (t.completed !== complete) {
        updateTask({ ...t, completed: complete });
        changed++;
      }
    });
    setSelectedIds({});
    showToast({
      title: complete
        ? `Marked ${changed || selectedCount} task${selectedCount === 1 ? '' : 's'} complete`
        : `Marked ${changed || selectedCount} task${selectedCount === 1 ? '' : 's'} pending`,
      variant: 'success',
    });
  };

  const handleConfirmBulkDelete = () => {
    const count = selectedVisibleTasks.length;
    selectedVisibleTasks.forEach((t) => deleteTask(t.id));
    setSelectedIds({});
    setBulkDeleteOpen(false);
    showToast({ title: `Deleted ${count} task${count === 1 ? '' : 's'}` });
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-6 animate-ff-fade-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Tasks
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1 font-mono tabular-nums">
            {completedCount} of {totalTasks} completed ({completionPercentage}%)
          </p>
        </div>

        <button
          onClick={() => {
            setEditingTask(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md transition-colors min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          <span>New Task</span>
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'completed', label: 'Completed' },
              { id: 'high_priority', label: 'High Priority' },
            ] as { id: TaskFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                activeFilter === tab.id
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
            />
          </div>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="all">All Categories</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as TaskSort)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="priority">Sort: Priority</option>
            <option value="deadline">Sort: Due Date</option>
            <option value="duration">Sort: Duration</option>
            <option value="created">Sort: Newest</option>
          </select>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {filteredTasks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-800 rounded-md bg-neutral-50 dark:bg-neutral-950 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-neutral-700 dark:text-neutral-300">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
              className="accent-neutral-950 dark:accent-white"
            />
            <span>
              {selectedCount > 0
                ? `${selectedCount} task${selectedCount === 1 ? '' : 's'} selected`
                : `Select all (${filteredTasks.length})`}
            </span>
          </label>

          {selectedCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => handleBulkComplete(true)}
                className="px-2.5 py-1.5 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium"
              >
                Mark Complete
              </button>
              <button
                onClick={() => handleBulkComplete(false)}
                className="px-2.5 py-1.5 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium"
              >
                Mark Pending
              </button>
              <button
                onClick={() => setBulkDeleteOpen(true)}
                className="px-2.5 py-1.5 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded font-medium"
              >
                Delete Selected
              </button>
              <button
                onClick={() => setSelectedIds({})}
                className="px-2 py-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* Task List */}
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-neutral-900 dark:text-white">
              {searchQuery || activeFilter !== 'all' || selectedSubject !== 'all'
                ? 'No tasks match your current view'
                : 'No tasks created yet'}
            </p>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto">
              Create a task with subtasks, due dates, and duration estimates to connect directly to focus sessions.
            </p>
            <button
              onClick={() => {
                setEditingTask(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Task</span>
            </button>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const hasSubtasks = Boolean(task.subtasks && task.subtasks.length > 0);
            const doneSubtasks = task.subtasks?.filter((s) => s.completed).length || 0;
            const isExpanded = Boolean(expandedTaskIds[task.id]);
            const isSelected = Boolean(selectedIds[task.id]);

            return (
              <div
                key={task.id}
                className={`p-4 sm:px-5 space-y-3 transition-colors ${
                  isSelected ? 'bg-neutral-50 dark:bg-neutral-900/50' : ''
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(task.id)}
                      aria-label={`Select ${task.title}`}
                      className="mt-1 accent-neutral-950 dark:accent-white shrink-0"
                    />

                    <button
                      onClick={() => toggleTask(task.id)}
                      aria-label={task.completed ? 'Mark pending' : 'Mark completed'}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        task.completed
                          ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                          : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-950 dark:hover:border-neutral-300'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-medium ${
                            task.completed
                              ? 'line-through text-neutral-400'
                              : 'text-neutral-950 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>

                      {task.description && (
                        <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                          {task.description}
                        </p>
                      )}

                      <div className="flex items-center gap-2 text-xs text-neutral-500 mt-1.5 flex-wrap">
                        <span className="font-medium text-neutral-700 dark:text-neutral-300">
                          {task.subject}
                        </span>
                        {task.taskType === 'assignment' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-neutral-700 dark:text-neutral-300">
                              Assignment
                            </span>
                          </>
                        )}
                        {task.taskType === 'revision' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-neutral-700 dark:text-neutral-300">
                              Revision
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">
                          {task.priority} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{task.estimatedDuration}m</span>
                        {task.deadline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Due {task.deadline}</span>
                          </>
                        )}
                        {task.plannedDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Planned {task.plannedDate}</span>
                          </>
                        )}
                        {task.recurrence && task.recurrence !== 'none' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 capitalize">
                              <Repeat className="w-3 h-3" />
                              {task.recurrence}
                            </span>
                          </>
                        )}
                        {hasSubtasks && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              onClick={() => toggleExpand(task.id)}
                              className="inline-flex items-center gap-1 font-mono text-neutral-700 dark:text-neutral-300 hover:underline"
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3 h-3" />
                              ) : (
                                <ChevronRight className="w-3 h-3" />
                              )}
                              <span>
                                {doneSubtasks}/{task.subtasks!.length} subtasks
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    {!task.completed && (
                      <button
                        onClick={() => startTimerForTask(task)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                      >
                        <Play className="w-3 h-3" />
                        <span>Focus</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setEditingTask(task);
                        setIsModalOpen(true);
                      }}
                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                      aria-label="Edit task"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setTaskToDelete(task)}
                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                      aria-label="Delete task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expandable Subtasks Checklist */}
                {hasSubtasks && isExpanded && (
                  <div className="pl-12 space-y-1.5 pt-1">
                    {task.subtasks!.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => toggleSubtask(task.id, st.id)}
                        className="flex items-center gap-2.5 text-xs text-left w-full py-1 hover:text-neutral-950 dark:hover:text-white"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            st.completed
                              ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                              : 'border-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {st.completed && <Check className="w-3 h-3" />}
                        </span>
                        <span className={st.completed ? 'line-through text-neutral-400' : ''}>
                          {st.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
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

      <ConfirmDialog
        isOpen={bulkDeleteOpen}
        title="Delete Selected Tasks"
        description={`Delete ${selectedCount} selected task${selectedCount === 1 ? '' : 's'}? This action cannot be undone.`}
        confirmLabel="Delete All"
        onConfirm={handleConfirmBulkDelete}
        onCancel={() => setBulkDeleteOpen(false)}
      />
    </div>
  );
};
