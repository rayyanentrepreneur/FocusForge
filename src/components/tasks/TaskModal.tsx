import React, { useState, useEffect } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Priority, RecurrenceType, Subtask, Task } from '../../types';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: Task | null;
  defaultPlannedDate?: string;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  taskToEdit,
  defaultPlannedDate,
}) => {
  const {
    subjects,
    subjectRecords,
    chapters,
    addSubject,
    addSubjectRecord,
    addTask,
    updateTask,
  } = useApp();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState(subjects[0] || 'General Study');
  const [chapterId, setChapterId] = useState('');
  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [isAddingNewSubject, setIsAddingNewSubject] = useState(false);
  const [priority, setPriority] = useState<Priority>('medium');
  const [estimatedDuration, setEstimatedDuration] = useState<number>(25);
  const [deadline, setDeadline] = useState('');
  const [plannedDate, setPlannedDate] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setSubject(taskToEdit.subject);
      setChapterId(taskToEdit.chapterId || '');
      setPriority(taskToEdit.priority);
      setEstimatedDuration(taskToEdit.estimatedDuration);
      setDeadline(taskToEdit.deadline || '');
      setPlannedDate(taskToEdit.plannedDate || '');
      setRecurrence(taskToEdit.recurrence || 'none');
      setSubtasks(taskToEdit.subtasks || []);
    } else {
      setTitle('');
      setDescription('');
      setSubject(subjects[0] || 'General Study');
      setChapterId('');
      setPriority('medium');
      setEstimatedDuration(25);
      setDeadline('');
      setPlannedDate(defaultPlannedDate || '');
      setRecurrence('none');
      setSubtasks([]);
    }
    setIsAddingNewSubject(false);
    setNewSubjectInput('');
    setNewSubtaskTitle('');
    setError('');
  }, [taskToEdit, isOpen, subjects, defaultPlannedDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const matchedSubjectRecord = subjectRecords.find(
    (s) => s.name.toLowerCase() === subject.trim().toLowerCase()
  );
  const availableChapters = matchedSubjectRecord
    ? chapters.filter((c) => c.subjectId === matchedSubjectRecord.id)
    : [];

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: newSubtaskTitle.trim(),
        completed: false,
      },
    ]);
    setNewSubtaskTitle('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a task title.');
      return;
    }

    if (isAddingNewSubject && !newSubjectInput.trim()) {
      setError('Enter a new category name or cancel adding a category.');
      return;
    }

    const durationNum = Number(estimatedDuration);
    if (!Number.isFinite(durationNum) || durationNum < 1 || durationNum > 1440) {
      setError('Estimated duration must be between 1 and 1440 minutes.');
      return;
    }

    let finalSubject = subject;
    let resolvedSubjectId = matchedSubjectRecord?.id;

    if (isAddingNewSubject && newSubjectInput.trim()) {
      finalSubject = newSubjectInput.trim();
      const existing = subjectRecords.find(
        (s) => s.name.toLowerCase() === finalSubject.toLowerCase()
      );
      if (existing) {
        resolvedSubjectId = existing.id;
      } else {
        resolvedSubjectId = addSubjectRecord({ name: finalSubject }).id;
      }
      addSubject(finalSubject);
    }

    if (taskToEdit) {
      updateTask({
        ...taskToEdit,
        title: title.trim(),
        description: description.trim() || undefined,
        subject: finalSubject,
        subjectId: resolvedSubjectId,
        chapterId: chapterId || undefined,
        priority,
        estimatedDuration: Math.round(durationNum),
        deadline: deadline || undefined,
        plannedDate: plannedDate || undefined,
        recurrence,
        subtasks: subtasks.length > 0 ? subtasks : undefined,
      });
      showToast({ title: 'Task updated', variant: 'success' });
    } else {
      addTask({
        title: title.trim(),
        description: description.trim() || undefined,
        subject: finalSubject,
        subjectId: resolvedSubjectId,
        chapterId: chapterId || undefined,
        priority,
        estimatedDuration: Math.round(durationNum),
        deadline: deadline || undefined,
        plannedDate: plannedDate || undefined,
        recurrence,
        subtasks: subtasks.length > 0 ? subtasks : undefined,
      });
      showToast({ title: 'Task created', variant: 'success' });
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-[#111111] rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-xl animate-ff-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 sticky top-0 bg-white dark:bg-[#111111] z-10">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            {taskToEdit ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-2.5 rounded border border-neutral-900 dark:border-neutral-200 bg-neutral-50 dark:bg-neutral-900 text-xs font-medium text-neutral-900 dark:text-neutral-100">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Complete Linear Algebra problem set"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes, chapters, or scope..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300 resize-none"
            />
          </div>

          {/* Category / Subject */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Category
            </label>
            {!isAddingNewSubject ? (
              <div className="flex gap-2">
                <select
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setChapterId('');
                  }}
                  className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsAddingNewSubject(true)}
                  className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 whitespace-nowrap"
                >
                  + New
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubjectInput}
                  onChange={(e) => {
                    setNewSubjectInput(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="New category name..."
                  className="flex-1 px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-950 dark:border-neutral-300 rounded-md"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsAddingNewSubject(false);
                    setNewSubjectInput('');
                    setError('');
                  }}
                  className="px-3 py-2 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {!isAddingNewSubject && availableChapters.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Syllabus Chapter (Optional)
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              >
                <option value="">None</option>
                {availableChapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.chapterNumber !== undefined ? `Ch ${ch.chapterNumber}: ` : ''}
                    {ch.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Priority
              </label>
              <div className="grid grid-cols-3 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
                {(['low', 'medium', 'high'] as Priority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-1.5 text-xs font-medium capitalize rounded transition-colors ${
                      priority === p
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                        : 'text-neutral-500'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Recurrence
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Due Date (Optional)
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                Planned Study Date (Optional)
              </label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1">
              Estimated Duration (minutes)
            </label>
            <div className="flex items-center gap-1.5 flex-wrap">
              {[15, 25, 45, 60, 90].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setEstimatedDuration(mins);
                    if (error) setError('');
                  }}
                  className={`px-3 py-1.5 text-xs font-mono rounded border transition-colors ${
                    estimatedDuration === mins
                      ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                      : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {mins}m
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={1440}
                value={estimatedDuration}
                onChange={(e) => {
                  setEstimatedDuration(Number(e.target.value));
                  if (error) setError('');
                }}
                className="w-20 ml-auto px-2.5 py-1.5 text-xs font-mono text-center bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded"
              />
            </div>
          </div>

          {/* Subtasks */}
          <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Subtasks ({subtasks.length})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder="Add a step..."
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                className="px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {subtasks.length > 0 && (
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded"
                  >
                    <span className="truncate">{st.title}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                      className="text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
                      aria-label="Remove subtask"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-md transition-colors"
            >
              {taskToEdit ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
