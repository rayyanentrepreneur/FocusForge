import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  FileText,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { Assignment, AssignmentStatus, Priority } from '../../types';
import { formatDateKey } from '../../utils/analytics';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AssignmentModal } from './AssignmentModal';

type AssignmentViewTab = 'all' | 'today' | 'upcoming' | 'overdue' | 'submitted';
type AssignmentSort = 'due_date' | 'priority' | 'created';

export const AssignmentsView: React.FC = () => {
  const {
    assignments,
    subjectRecords,
    chapters,
    tasks,
    setAssignmentStatus,
    deleteAssignment,
    startTimerForTask,
    openSubjectDetail,
  } = useApp();
  const { showToast } = useToast();

  const [viewTab, setViewTab] = useState<AssignmentViewTab>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<AssignmentSort>('due_date');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Assignment | null>(null);

  const todayKey = formatDateKey(new Date());

  const stats = useMemo(() => {
    const active = assignments.filter((a) => a.status !== 'submitted');
    const dueToday = active.filter((a) => a.dueDate === todayKey).length;
    const overdue = active.filter((a) => a.dueDate < todayKey).length;
    const submitted = assignments.filter((a) => a.status === 'submitted').length;
    return { activeCount: active.length, dueToday, overdue, submitted };
  }, [assignments, todayKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments
      .filter((a) => {
        if (viewTab === 'today') {
          if (a.dueDate !== todayKey || a.status === 'submitted') return false;
        } else if (viewTab === 'upcoming') {
          if (a.dueDate <= todayKey || a.status === 'submitted') return false;
        } else if (viewTab === 'overdue') {
          if (a.dueDate >= todayKey || a.status === 'submitted') return false;
        } else if (viewTab === 'submitted') {
          if (a.status !== 'submitted') return false;
        }

        if (subjectFilter !== 'all' && a.subjectId !== subjectFilter) return false;
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && a.priority !== priorityFilter) return false;

        if (q) {
          const subjectObj = subjectRecords.find((s) => s.id === a.subjectId);
          const subjLabel = subjectObj?.name || a.subjectName;
          const match =
            a.title.toLowerCase().includes(q) ||
            subjLabel.toLowerCase().includes(q) ||
            (a.description && a.description.toLowerCase().includes(q));
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'submitted' && b.status !== 'submitted') return 1;
        if (a.status !== 'submitted' && b.status === 'submitted') return -1;
        if (sortBy === 'priority') {
          const weights: Record<Priority, number> = { high: 3, medium: 2, low: 1 };
          return weights[b.priority] - weights[a.priority];
        }
        if (sortBy === 'created') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [
    assignments,
    viewTab,
    subjectFilter,
    statusFilter,
    priorityFilter,
    sortBy,
    search,
    todayKey,
    subjectRecords,
  ]);

  const handleLaunchFocus = (assignment: Assignment) => {
    const linkedTask = tasks.find(
      (t) => t.id === assignment.linkedTaskId || t.assignmentId === assignment.id
    );
    if (linkedTask) {
      startTimerForTask(linkedTask);
    }
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Assignments
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Track homework, projects, practicals, and deadlines synced directly with My Tasks.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingAssignment(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Assignment</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        <div className="p-4">
          <div className="text-xs text-neutral-500">Active</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {stats.activeCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Due Today</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {stats.dueToday}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Overdue</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {stats.overdue}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">Submitted</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
            {stats.submitted}
          </div>
        </div>
      </div>

      {/* View Tabs & Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'overdue', label: `Overdue (${stats.overdue})` },
              { id: 'submitted', label: 'Submitted' },
            ] as { id: AssignmentViewTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewTab(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                viewTab === tab.id
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assignments..."
              className="w-full pl-8 pr-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="all">All Subjects</option>
            {subjectRecords.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="all">All Statuses</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="submitted">Submitted</option>
          </select>

          <div className="flex gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
            >
              <option value="all">All Priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AssignmentSort)}
              aria-label="Sort assignments"
              className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
            >
              <option value="due_date">Due Date</option>
              <option value="priority">Priority</option>
              <option value="created">Newest</option>
            </select>
          </div>
        </div>
      </div>

      {/* Assignments List */}
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <FileText className="w-7 h-7 text-neutral-400 mx-auto stroke-[1.5]" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-neutral-950 dark:text-white">
                {assignments.length === 0 ? 'No assignments yet' : 'No matching assignments'}
              </p>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Add assignments to manage due dates, status, and focus sessions seamlessly across FocusForge.
              </p>
            </div>
            {assignments.length === 0 && (
              <button
                onClick={() => {
                  setEditingAssignment(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Assignment</span>
              </button>
            )}
          </div>
        ) : (
          filtered.map((a) => {
            const subjectObj = subjectRecords.find((s) => s.id === a.subjectId);
            const subjectLabel = subjectObj?.name || a.subjectName;
            const chapObj = a.chapterId ? chapters.find((c) => c.id === a.chapterId) : undefined;
            const isOverdue = a.dueDate < todayKey && a.status !== 'submitted';
            const isSubmitted = a.status === 'submitted';

            return (
              <div
                key={a.id}
                className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    onClick={() =>
                      setAssignmentStatus(a.id, isSubmitted ? 'in_progress' : 'submitted')
                    }
                    aria-label={isSubmitted ? 'Reopen assignment' : 'Mark submitted'}
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      isSubmitted
                        ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                        : 'border-neutral-300 dark:border-neutral-700 hover:border-neutral-950 dark:hover:border-neutral-300'
                    }`}
                  >
                    {isSubmitted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-sm font-medium ${
                        isSubmitted
                          ? 'line-through text-neutral-400'
                          : 'text-neutral-950 dark:text-white'
                      }`}
                    >
                      {a.title}
                    </div>
                    {a.description && (
                      <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{a.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 mt-1.5">
                      {subjectObj ? (
                        <button
                          onClick={() => openSubjectDetail(subjectObj.id)}
                          className="font-medium text-neutral-800 dark:text-neutral-200 hover:underline underline-offset-4"
                        >
                          {subjectLabel}
                        </button>
                      ) : (
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {subjectLabel}
                        </span>
                      )}
                      {chapObj && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{chapObj.title}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-mono tabular-nums ${
                          isOverdue ? 'font-semibold text-neutral-950 dark:text-white' : ''
                        }`}
                      >
                        Due {a.dueDate}
                        {isOverdue ? ' (Overdue)' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{a.priority} priority</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{a.estimatedDuration}m</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-8 md:pl-0">
                  <select
                    value={a.status}
                    onChange={(e) => setAssignmentStatus(a.id, e.target.value as AssignmentStatus)}
                    aria-label={`Status for ${a.title}`}
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md min-h-[36px]"
                  >
                    <option value="not_started">Not Started</option>
                    <option value="in_progress">In Progress</option>
                    <option value="submitted">Submitted</option>
                  </select>

                  {!isSubmitted && a.linkedTaskId && (
                    <button
                      onClick={() => handleLaunchFocus(a)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors min-h-[36px]"
                    >
                      <Play className="w-3 h-3" />
                      <span>Focus</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setEditingAssignment(a);
                      setModalOpen(true);
                    }}
                    className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
                    aria-label="Edit assignment"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirmDelete(a)}
                    className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
                    aria-label="Delete assignment"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AssignmentModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAssignment(null);
        }}
        assignmentToEdit={editingAssignment}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title="Delete Assignment?"
        description={
          confirmDelete
            ? `Delete "${confirmDelete.title}" and its synced task entry?`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          const deletedTitle = confirmDelete.title;
          deleteAssignment(confirmDelete.id);
          setConfirmDelete(null);
          showToast({ title: 'Assignment deleted', description: deletedTitle });
        }}
      />
    </div>
  );
};
