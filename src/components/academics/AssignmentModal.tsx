import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { Assignment, AssignmentStatus, Priority } from '../../types';
import { formatDateKey } from '../../utils/analytics';

interface AssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignmentToEdit?: Assignment | null;
  defaultSubjectId?: string;
}

export const AssignmentModal: React.FC<AssignmentModalProps> = ({
  isOpen,
  onClose,
  assignmentToEdit,
  defaultSubjectId,
}) => {
  const {
    subjectRecords,
    chapters,
    topics,
    addAssignment,
    updateAssignment,
    addSubjectRecord,
  } = useApp();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [addingSubject, setAddingSubject] = useState(false);
  const [chapterId, setChapterId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [dueDate, setDueDate] = useState(formatDateKey(new Date()));
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<AssignmentStatus>('not_started');
  const [estimatedDuration, setEstimatedDuration] = useState(45);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (assignmentToEdit) {
      setTitle(assignmentToEdit.title);
      setDescription(assignmentToEdit.description || '');
      setSubjectId(assignmentToEdit.subjectId);
      setChapterId(assignmentToEdit.chapterId || '');
      setTopicId(assignmentToEdit.topicId || '');
      setDueDate(assignmentToEdit.dueDate);
      setPriority(assignmentToEdit.priority);
      setStatus(assignmentToEdit.status);
      setEstimatedDuration(assignmentToEdit.estimatedDuration || 45);
    } else {
      setTitle('');
      setDescription('');
      setSubjectId(defaultSubjectId || subjectRecords[0]?.id || '');
      setChapterId('');
      setTopicId('');
      setDueDate(formatDateKey(new Date()));
      setPriority('medium');
      setStatus('not_started');
      setEstimatedDuration(45);
    }
    setAddingSubject(subjectRecords.length === 0 && !assignmentToEdit);
    setNewSubjectName('');
    setError('');
  }, [isOpen, assignmentToEdit, defaultSubjectId, subjectRecords]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const subjectChapters = useMemo(
    () =>
      chapters
        .filter((c) => c.subjectId === subjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, subjectId]
  );

  const chapterTopics = useMemo(
    () => topics.filter((t) => t.chapterId === chapterId),
    [topics, chapterId]
  );

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Assignment title is required.');
      return;
    }

    let resolvedSubjectId = subjectId;
    if (addingSubject) {
      if (!newSubjectName.trim()) {
        setError('Enter a subject name or select an existing subject.');
        return;
      }
      const existing = subjectRecords.find(
        (s) => s.name.toLowerCase() === newSubjectName.trim().toLowerCase()
      );
      resolvedSubjectId = existing
        ? existing.id
        : addSubjectRecord({ name: newSubjectName.trim() }).id;
    }

    if (!resolvedSubjectId) {
      setError('Please select or create a subject.');
      return;
    }

    const durationNum = Number(estimatedDuration);
    if (!Number.isFinite(durationNum) || durationNum < 5 || durationNum > 1440) {
      setError('Estimated effort must be between 5 and 1440 minutes.');
      return;
    }

    if (assignmentToEdit) {
      updateAssignment({
        ...assignmentToEdit,
        title: title.trim(),
        description: description.trim() || undefined,
        subjectId: resolvedSubjectId,
        chapterId: chapterId || undefined,
        topicId: topicId || undefined,
        dueDate,
        priority,
        status,
        estimatedDuration: Math.round(durationNum),
      });
      showToast({ title: 'Assignment updated', description: title.trim(), variant: 'success' });
    } else {
      addAssignment({
        title: title.trim(),
        description: description.trim() || undefined,
        subjectId: resolvedSubjectId,
        chapterId: chapterId || undefined,
        topicId: topicId || undefined,
        dueDate,
        priority,
        status,
        estimatedDuration: Math.round(durationNum),
      });
      showToast({ title: 'Assignment created', description: title.trim(), variant: 'success' });
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl animate-ff-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assignment-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between sticky top-0 bg-white dark:bg-[#111111] z-10">
          <h2 id="assignment-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
            {assignmentToEdit ? 'Edit Assignment' : 'New Assignment'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Title <span className="text-neutral-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Operating Systems Lab 4 Report"
              maxLength={200}
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
            />
          </div>

          {/* Subject Selection */}
          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Subject <span className="text-neutral-400">*</span>
            </label>
            {!addingSubject ? (
              <div className="flex gap-2">
                <select
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setChapterId('');
                    setTopicId('');
                  }}
                  className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  {subjectRecords.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setAddingSubject(true)}
                  className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 whitespace-nowrap"
                >
                  + Subject
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => {
                    setNewSubjectName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="New subject name..."
                  maxLength={80}
                  className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-950 dark:border-neutral-300 rounded-md"
                />
                {subjectRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAddingSubject(false)}
                    className="px-3 py-2 text-xs text-neutral-500"
                  >
                    Select existing
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Optional Chapter / Topic link */}
          {!addingSubject && subjectChapters.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Chapter (optional)
                </label>
                <select
                  value={chapterId}
                  onChange={(e) => {
                    setChapterId(e.target.value);
                    setTopicId('');
                  }}
                  className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  <option value="">None</option>
                  {subjectChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {chapterId && chapterTopics.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Topic (optional)
                  </label>
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    <option value="">None</option>
                    {chapterTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Estimated Effort (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={1440}
                value={estimatedDuration}
                onChange={(e) => setEstimatedDuration(Number(e.target.value))}
                className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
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
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="submitted">Submitted</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Description / Instructions (optional)
            </label>
            <textarea
              rows={3}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Submission guidelines, rubric, or requirements..."
              className="w-full px-3.5 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
            />
          </div>

          <p className="text-[11px] text-neutral-500">
            Synced automatically with My Tasks so you can focus on and track this assignment anywhere in FocusForge.
          </p>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              {assignmentToEdit ? 'Save Assignment' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
