import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ExamRecord } from '../../types';
import { formatDateKey } from '../../utils/analytics';

interface ExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  examToEdit?: ExamRecord | null;
  defaultSubjectId?: string;
}

export const ExamModal: React.FC<ExamModalProps> = ({
  isOpen,
  onClose,
  examToEdit,
  defaultSubjectId,
}) => {
  const { subjectRecords, chapters, addExam, updateExam, addSubjectRecord } = useApp();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [addingSubject, setAddingSubject] = useState(false);
  const [examDate, setExamDate] = useState(formatDateKey(new Date(Date.now() + 7 * 86400000)));
  const [startTime, setStartTime] = useState('');
  const [maxMarks, setMaxMarks] = useState('');
  const [location, setLocation] = useState('');
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (examToEdit) {
      setTitle(examToEdit.title);
      setSubjectId(examToEdit.subjectId);
      setExamDate(examToEdit.examDate);
      setStartTime(examToEdit.startTime || '');
      setMaxMarks(examToEdit.maxMarks !== undefined ? String(examToEdit.maxMarks) : '');
      setLocation(examToEdit.location || '');
      setSelectedChapterIds(examToEdit.chapterIds || []);
      setNotes(examToEdit.notes || '');
    } else {
      setTitle('');
      setSubjectId(defaultSubjectId || subjectRecords[0]?.id || '');
      setExamDate(formatDateKey(new Date(Date.now() + 7 * 86400000)));
      setStartTime('');
      setMaxMarks('');
      setLocation('');
      setSelectedChapterIds([]);
      setNotes('');
    }
    setAddingSubject(subjectRecords.length === 0 && !examToEdit);
    setNewSubjectName('');
    setError('');
  }, [isOpen, examToEdit, defaultSubjectId, subjectRecords]);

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

  if (!isOpen) return null;

  const toggleChapter = (cid: string) => {
    setSelectedChapterIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Exam title is required.');
      return;
    }

    let resolvedSubjectId = subjectId;
    if (addingSubject) {
      if (!newSubjectName.trim()) {
        setError('Enter a subject name.');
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

    let parsedMarks: number | undefined = undefined;
    if (maxMarks.trim()) {
      const n = Number(maxMarks);
      if (!Number.isFinite(n) || n < 1 || n > 10000) {
        setError('Maximum marks must be between 1 and 10,000.');
        return;
      }
      parsedMarks = n;
    }

    const validChapterIds = selectedChapterIds.filter((cid) =>
      chapters.some((c) => c.id === cid && c.subjectId === resolvedSubjectId)
    );

    if (examToEdit) {
      updateExam({
        ...examToEdit,
        title: title.trim(),
        subjectId: resolvedSubjectId,
        examDate,
        startTime: startTime.trim() || undefined,
        maxMarks: parsedMarks,
        location: location.trim() || undefined,
        chapterIds: validChapterIds,
        notes: notes.trim() || undefined,
      });
      showToast({ title: 'Exam updated', description: title.trim(), variant: 'success' });
    } else {
      addExam({
        title: title.trim(),
        subjectId: resolvedSubjectId,
        examDate,
        startTime: startTime.trim() || undefined,
        maxMarks: parsedMarks,
        location: location.trim() || undefined,
        chapterIds: validChapterIds,
        notes: notes.trim() || undefined,
      });
      showToast({ title: 'Exam scheduled', description: title.trim(), variant: 'success' });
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
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-modal-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl animate-ff-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between sticky top-0 bg-white dark:bg-[#111111] z-10">
          <h2 id="exam-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
            {examToEdit ? 'Edit Exam' : 'Schedule Exam'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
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
              Exam Title <span className="text-neutral-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Linear Algebra Midterm"
              maxLength={200}
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>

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
                    setSelectedChapterIds([]);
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
                  className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  + Subject
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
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
                    Existing
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Exam Date
              </label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Start Time (optional)
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Maximum Marks (optional)
              </label>
              <input
                type="number"
                min={1}
                max={10000}
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                placeholder="e.g., 100"
                className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Location / Hall (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Main Exam Hall"
                maxLength={120}
                className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>
          </div>

          {/* Syllabus Chapters Included */}
          {!addingSubject && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Syllabus Chapters Included ({selectedChapterIds.length})
                </label>
                {subjectChapters.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedChapterIds(
                        selectedChapterIds.length === subjectChapters.length
                          ? []
                          : subjectChapters.map((c) => c.id)
                      )
                    }
                    className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4"
                  >
                    {selectedChapterIds.length === subjectChapters.length
                      ? 'Clear all'
                      : 'Select all'}
                  </button>
                )}
              </div>

              {subjectChapters.length === 0 ? (
                <div className="p-3 rounded-md border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500">
                  No syllabus chapters added for this subject yet. You can link chapters later after adding them in Syllabus.
                </div>
              ) : (
                <div className="max-h-40 overflow-y-auto border border-neutral-200 dark:border-neutral-800 rounded-md divide-y divide-neutral-100 dark:divide-neutral-800">
                  {subjectChapters.map((ch) => (
                    <label
                      key={ch.id}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900"
                    >
                      <input
                        type="checkbox"
                        checked={selectedChapterIds.includes(ch.id)}
                        onChange={() => toggleChapter(ch.id)}
                      />
                      <span className="truncate">
                        {ch.chapterNumber !== undefined ? `Ch ${ch.chapterNumber}: ` : ''}
                        {ch.title}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Allowed materials, format, weightage..."
              className="w-full px-3.5 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2.5 border-t border-neutral-200 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              {examToEdit ? 'Save Exam' : 'Schedule Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
