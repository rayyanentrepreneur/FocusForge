import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Edit2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { SyllabusChapter, SyllabusTopic, TopicStatus } from '../../types';
import {
  calculateChapterProgress,
  calculateOverallSyllabusProgress,
  calculateSubjectProgress,
} from '../../utils/academic';
import { ConfirmDialog } from '../common/ConfirmDialog';

const TOPIC_STATUS_OPTIONS: { value: TopicStatus; label: string }[] = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'learning', label: 'Learning' },
  { value: 'completed', label: 'Completed' },
];

export const SyllabusView: React.FC = () => {
  const {
    subjectRecords,
    chapters,
    topics,
    notes,
    flashcardDecks,
    quizzes,
    studyMaterials,
    selectedSubjectId,
    addChapter,
    updateChapter,
    deleteChapter,
    markChapterCompleted,
    addTopic,
    updateTopic,
    setTopicStatus,
    deleteTopic,
    openChapterDetail,
    setQuickNewSubjectModalOpen,
  } = useApp();
  const { showToast } = useToast();

  const [activeSubjectId, setActiveSubjectId] = useState<string>(() => {
    if (selectedSubjectId && subjectRecords.some((s) => s.id === selectedSubjectId)) {
      return selectedSubjectId;
    }
    return subjectRecords[0]?.id || '';
  });

  useEffect(() => {
    if (selectedSubjectId && subjectRecords.some((s) => s.id === selectedSubjectId)) {
      setActiveSubjectId(selectedSubjectId);
    } else if (!subjectRecords.some((s) => s.id === activeSubjectId)) {
      setActiveSubjectId(subjectRecords[0]?.id || '');
    }
  }, [selectedSubjectId, subjectRecords, activeSubjectId]);

  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [selectedTopicsByChapter, setSelectedTopicsByChapter] = useState<Record<string, string[]>>({});
  const [chapterModalOpen, setChapterModalOpen] = useState(false);
  const [editingChapter, setEditingChapter] = useState<SyllabusChapter | null>(null);
  const [chapTitle, setChapTitle] = useState('');
  const [chapNum, setChapNum] = useState('');
  const [chapNotes, setChapNotes] = useState('');
  const [chapError, setChapError] = useState('');

  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [editingTopic, setEditingTopic] = useState<SyllabusTopic | null>(null);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicNotes, setEditTopicNotes] = useState('');
  const [topicEditError, setTopicEditError] = useState('');

  const [confirmDeleteChapter, setConfirmDeleteChapter] = useState<SyllabusChapter | null>(null);
  const [confirmDeleteTopic, setConfirmDeleteTopic] = useState<SyllabusTopic | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<{
    chapterId: string;
    topicIds: string[];
  } | null>(null);

  useEffect(() => {
    if (!chapterModalOpen && !editingTopic) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (editingTopic) setEditingTopic(null);
        else if (chapterModalOpen) setChapterModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [chapterModalOpen, editingTopic]);

  const overallProgress = useMemo(
    () => calculateOverallSyllabusProgress(chapters, topics),
    [chapters, topics]
  );

  const activeSubject = useMemo(
    () => subjectRecords.find((s) => s.id === activeSubjectId) || null,
    [subjectRecords, activeSubjectId]
  );

  const subjectProgress = useMemo(
    () =>
      activeSubject
        ? calculateSubjectProgress(activeSubject.id, chapters, topics)
        : null,
    [activeSubject, chapters, topics]
  );

  const subjectChapters = useMemo(() => {
    if (!activeSubject) return [];
    return chapters
      .filter((c) => c.subjectId === activeSubject.id)
      .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999));
  }, [activeSubject, chapters]);

  const toggleExpand = (chapterId: string) => {
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const openCreateChapter = () => {
    setEditingChapter(null);
    setChapTitle('');
    setChapNum(String(subjectChapters.length + 1));
    setChapNotes('');
    setChapError('');
    setChapterModalOpen(true);
  };

  const openEditChapter = (chap: SyllabusChapter) => {
    setEditingChapter(chap);
    setChapTitle(chap.title);
    setChapNum(chap.chapterNumber !== undefined ? String(chap.chapterNumber) : '');
    setChapNotes(chap.notes || '');
    setChapError('');
    setChapterModalOpen(true);
  };

  const handleSaveChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    const cleanTitle = chapTitle.trim();
    if (!cleanTitle) {
      setChapError('Chapter title is required.');
      return;
    }
    const parsedNum = chapNum.trim() ? Number(chapNum) : undefined;
    if (parsedNum !== undefined && (!Number.isFinite(parsedNum) || parsedNum < 0 || parsedNum > 500)) {
      setChapError('Chapter number must be between 0 and 500.');
      return;
    }
    if (editingChapter) {
      updateChapter({
        ...editingChapter,
        title: cleanTitle,
        chapterNumber: parsedNum,
        notes: chapNotes.trim() || undefined,
      });
      showToast({ title: 'Chapter updated', description: cleanTitle, variant: 'success' });
    } else {
      const created = addChapter({
        subjectId: activeSubject.id,
        title: cleanTitle,
        chapterNumber: parsedNum,
        notes: chapNotes.trim() || undefined,
      });
      setExpandedChapters((prev) => ({ ...prev, [created.id]: true }));
      showToast({ title: 'Chapter added', description: cleanTitle, variant: 'success' });
    }
    setChapterModalOpen(false);
  };

  const handleQuickAddTopic = (e: React.FormEvent, chapterId: string) => {
    e.preventDefault();
    if (!activeSubject) return;
    const title = (topicInputs[chapterId] || '').trim();
    if (!title) {
      showToast({ title: 'Enter a topic title first', variant: 'error' });
      return;
    }
    addTopic({
      subjectId: activeSubject.id,
      chapterId,
      title,
      status: 'not_started',
    });
    setTopicInputs((prev) => ({ ...prev, [chapterId]: '' }));
    showToast({ title: 'Topic added', description: title, variant: 'success' });
  };

  const handleSaveTopicEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTopic) return;
    const cleanTitle = editTopicTitle.trim();
    if (!cleanTitle) {
      setTopicEditError('Topic title is required.');
      return;
    }
    updateTopic({
      ...editingTopic,
      title: cleanTitle,
      notes: editTopicNotes.trim() || undefined,
    });
    setEditingTopic(null);
    showToast({ title: 'Topic updated', description: cleanTitle, variant: 'success' });
  };

  const toggleSelectTopic = (chapterId: string, topicId: string) => {
    setSelectedTopicsByChapter((prev) => {
      const current = prev[chapterId] || [];
      const next = current.includes(topicId)
        ? current.filter((id) => id !== topicId)
        : [...current, topicId];
      return { ...prev, [chapterId]: next };
    });
  };

  const toggleSelectAllTopics = (chapterId: string, chapTopics: SyllabusTopic[]) => {
    const validIds = chapTopics.map((t) => t.id);
    const current = (selectedTopicsByChapter[chapterId] || []).filter((id) =>
      validIds.includes(id)
    );
    setSelectedTopicsByChapter((prev) => ({
      ...prev,
      [chapterId]: current.length === validIds.length ? [] : validIds,
    }));
  };

  const handleBulkStatus = (chapterId: string, topicIds: string[], status: TopicStatus) => {
    topicIds.forEach((id) => setTopicStatus(id, status));
    setSelectedTopicsByChapter((prev) => ({ ...prev, [chapterId]: [] }));
    const label = TOPIC_STATUS_OPTIONS.find((o) => o.value === status)?.label || status;
    showToast({
      title: `${topicIds.length} topic${topicIds.length === 1 ? '' : 's'} updated`,
      description: `Marked as ${label}`,
      variant: 'success',
    });
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Syllabus Tracker
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Track Subject → Chapters → Topics with live topic-weighted completion progress.
          </p>
        </div>

        {activeSubject && (
          <button
            onClick={openCreateChapter}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Chapter</span>
          </button>
        )}
      </div>

      {/* Overall Syllabus Overview */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-500">Overall Syllabus Progress</span>
            <span className="text-sm font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
              {overallProgress.percentage}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
              style={{ width: `${overallProgress.percentage}%` }}
            />
          </div>
          <div className="text-xs text-neutral-500 font-mono tabular-nums">
            {overallProgress.completedChapters} / {overallProgress.totalChapters} chapters ·{' '}
            {overallProgress.completedTopics} / {overallProgress.totalTopics} topics completed
          </div>
        </div>

        {activeSubject && subjectProgress && (
          <div className="p-5 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50 dark:bg-[#111111] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-500 truncate pr-2">
                {activeSubject.name} Progress
              </span>
              <span className="text-sm font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                {subjectProgress.percentage}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                style={{ width: `${subjectProgress.percentage}%` }}
              />
            </div>
            <div className="text-xs text-neutral-500 font-mono tabular-nums">
              {subjectProgress.completedChapters} / {subjectProgress.totalChapters} chapters ·{' '}
              {subjectProgress.completedTopics} completed · {subjectProgress.learningTopics} learning
            </div>
          </div>
        )}
      </section>

      {/* Subject Switcher */}
      {subjectRecords.length === 0 ? (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-4">
          <BookOpen className="w-7 h-7 text-neutral-400 mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Create a subject first
            </h2>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Syllabus chapters and topics belong to a subject. Add your first academic subject to start building its syllabus.
            </p>
          </div>
          <button
            onClick={() => setQuickNewSubjectModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Subject</span>
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {subjectRecords.map((subj) => {
                const isSelected = subj.id === activeSubjectId;
                const sp = calculateSubjectProgress(subj.id, chapters, topics);
                return (
                  <button
                    key={subj.id}
                    onClick={() => setActiveSubjectId(subj.id)}
                    className={`px-3.5 py-2 text-xs rounded-md border transition-colors whitespace-nowrap min-h-[40px] flex items-center gap-2 ${
                      isSelected
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white font-semibold'
                        : 'bg-white dark:bg-[#111111] text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600'
                    }`}
                  >
                    <span>{subj.name}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        isSelected ? 'text-neutral-300 dark:text-neutral-700' : 'text-neutral-400'
                      }`}
                    >
                      {sp.percentage}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapters List */}
          <div className="space-y-4">
            {subjectChapters.length === 0 ? (
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-10 text-center space-y-3">
                <p className="text-xs text-neutral-500">
                  No chapters added for {activeSubject?.name} yet.
                </p>
                <button
                  onClick={openCreateChapter}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Chapter</span>
                </button>
              </div>
            ) : (
              subjectChapters.map((chap) => {
                const chProg = calculateChapterProgress(chap.id, topics);
                const chapTopics = topics.filter((t) => t.chapterId === chap.id);
                const isExpanded = expandedChapters[chap.id] ?? true;

                return (
                  <div
                    key={chap.id}
                    className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] overflow-hidden"
                  >
                    {/* Chapter Header */}
                    <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <button
                        onClick={() => toggleExpand(chap.id)}
                        className="flex items-start gap-3 text-left min-w-0 flex-1 min-h-[44px]"
                      >
                        <span className="mt-0.5 text-neutral-500 shrink-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {chap.chapterNumber !== undefined && (
                              <span className="text-xs font-mono text-neutral-500">
                                Ch. {chap.chapterNumber}
                              </span>
                            )}
                            <h3 className="text-sm sm:text-base font-semibold text-neutral-950 dark:text-white">
                              {chap.title}
                            </h3>
                          </div>
                          {chap.notes && (
                            <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{chap.notes}</p>
                          )}
                          <div className="text-xs text-neutral-500 font-mono tabular-nums mt-1.5">
                            {chProg.completedTopics} / {chProg.totalTopics} topics completed (
                            {chProg.percentage}%) ·{' '}
                            {notes.filter((n) => n.chapterId === chap.id).length} notes ·{' '}
                            {flashcardDecks.filter((d) => d.chapterId === chap.id).length} decks ·{' '}
                            {quizzes.filter((q) => q.chapterId === chap.id).length} quizzes ·{' '}
                            {studyMaterials.filter((m) => m.chapterId === chap.id).length} materials
                          </div>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 sm:pl-0">
                        <button
                          onClick={() => openChapterDetail(chap.subjectId, chap.id)}
                          className="px-3 py-2 text-xs font-medium rounded-md border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[38px]"
                        >
                          Workspace
                        </button>
                        {chapTopics.length > 0 && (
                          <button
                            onClick={() =>
                              markChapterCompleted(chap.subjectId, chap.id, !chProg.isCompleted)
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors min-h-[38px] ${
                              chProg.isCompleted
                                ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                                : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {chProg.isCompleted ? 'Completed' : 'Mark Chapter Complete'}
                            </span>
                          </button>
                        )}
                        <button
                          onClick={() => openEditChapter(chap)}
                          className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded-md min-h-[38px] min-w-[38px] flex items-center justify-center"
                          aria-label="Edit chapter"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteChapter(chap)}
                          className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded-md min-h-[38px] min-w-[38px] flex items-center justify-center"
                          aria-label="Delete chapter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Chapter Progress Bar */}
                    <div className="h-1 bg-neutral-100 dark:bg-neutral-900 w-full">
                      <div
                        className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                        style={{ width: `${chProg.percentage}%` }}
                      />
                    </div>

                    {/* Expanded Topics Body */}
                    {isExpanded && (
                      <div className="p-4 sm:p-5 bg-neutral-50/60 dark:bg-[#0D0D0D] space-y-4 border-t border-neutral-100 dark:border-neutral-800">
                        {chapTopics.length > 0 && (() => {
                          const selectedIds = (selectedTopicsByChapter[chap.id] || []).filter((id) =>
                            chapTopics.some((t) => t.id === id)
                          );
                          const allSelected =
                            chapTopics.length > 0 && selectedIds.length === chapTopics.length;
                          return (
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                              <label className="inline-flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400 cursor-pointer select-none min-h-[32px]">
                                <input
                                  type="checkbox"
                                  checked={allSelected}
                                  onChange={() => toggleSelectAllTopics(chap.id, chapTopics)}
                                  className="rounded border-neutral-300 dark:border-neutral-700 accent-neutral-950 dark:accent-white"
                                />
                                <span>
                                  {selectedIds.length > 0
                                    ? `${selectedIds.length} of ${chapTopics.length} selected`
                                    : `Select all (${chapTopics.length})`}
                                </span>
                              </label>

                              {selectedIds.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleBulkStatus(chap.id, selectedIds, 'completed')}
                                    className="px-2.5 py-1 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                                  >
                                    Mark Completed
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleBulkStatus(chap.id, selectedIds, 'learning')}
                                    className="px-2.5 py-1 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                                  >
                                    Mark Learning
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleBulkStatus(chap.id, selectedIds, 'not_started')}
                                    className="px-2.5 py-1 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#111111] rounded hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                                  >
                                    Reset
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmBulkDelete({ chapterId: chap.id, topicIds: selectedIds })
                                    }
                                    className="px-2.5 py-1 text-[11px] font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded hover:bg-neutral-800 dark:hover:bg-neutral-200"
                                  >
                                    Delete ({selectedIds.length})
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Topic Rows */}
                        {chapTopics.length === 0 ? (
                          <div className="text-xs text-neutral-500 py-1">
                            No topics in this chapter yet. Add topics below to track chapter progress.
                          </div>
                        ) : (
                          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-md bg-white dark:bg-[#111111]">
                            {chapTopics.map((topic) => {
                              const isChecked = (selectedTopicsByChapter[chap.id] || []).includes(topic.id);
                              return (
                                <div
                                  key={topic.id}
                                  className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                                >
                                  <div className="flex items-start gap-3 min-w-0 flex-1">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => toggleSelectTopic(chap.id, topic.id)}
                                      aria-label={`Select ${topic.title}`}
                                      className="mt-1 rounded border-neutral-300 dark:border-neutral-700 accent-neutral-950 dark:accent-white shrink-0"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div
                                        className={`text-sm font-medium ${
                                          topic.status === 'completed'
                                            ? 'line-through text-neutral-400'
                                            : 'text-neutral-950 dark:text-white'
                                        }`}
                                      >
                                        {topic.title}
                                      </div>
                                      {topic.notes && (
                                        <div className="text-xs text-neutral-500 mt-0.5">
                                          {topic.notes}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0 pl-6 md:pl-0">
                                    {/* 3-State Status Switcher */}
                                    <div
                                      className="inline-flex border border-neutral-200 dark:border-neutral-800 rounded-md overflow-hidden"
                                      role="group"
                                      aria-label={`Status for ${topic.title}`}
                                    >
                                      {TOPIC_STATUS_OPTIONS.map((opt) => {
                                        const active = topic.status === opt.value;
                                        return (
                                          <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setTopicStatus(topic.id, opt.value)}
                                            className={`px-2.5 py-2 sm:py-1.5 text-[11px] font-medium transition-colors min-h-[36px] ${
                                              active
                                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                                                : 'bg-white dark:bg-[#111111] text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
                                            }`}
                                          >
                                            {opt.label}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <button
                                      onClick={() => {
                                        setEditingTopic(topic);
                                        setEditTopicTitle(topic.title);
                                        setEditTopicNotes(topic.notes || '');
                                        setTopicEditError('');
                                      }}
                                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
                                      aria-label="Edit topic"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => setConfirmDeleteTopic(topic)}
                                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded min-h-[36px] min-w-[36px] flex items-center justify-center"
                                      aria-label="Delete topic"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Quick Add Topic Form */}
                        <form
                          onSubmit={(e) => handleQuickAddTopic(e, chap.id)}
                          className="flex flex-col sm:flex-row gap-2"
                        >
                          <input
                            type="text"
                            value={topicInputs[chap.id] || ''}
                            onChange={(e) =>
                              setTopicInputs((prev) => ({ ...prev, [chap.id]: e.target.value }))
                            }
                            placeholder="Add a topic inside this chapter..."
                            maxLength={200}
                            className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-950 dark:text-white rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors min-h-[42px]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Topic</span>
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Chapter Add/Edit Modal */}
      {chapterModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setChapterModalOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="chapter-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden animate-ff-modal"
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 id="chapter-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
                {editingChapter ? 'Edit Chapter' : 'Add Chapter'}
              </h2>
              <button
                type="button"
                onClick={() => setChapterModalOpen(false)}
                aria-label="Close"
                className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveChapter} className="p-6 space-y-4">
              {chapError && (
                <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  {chapError}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Number
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={chapNum}
                    onChange={(e) => {
                      setChapNum(e.target.value);
                      if (chapError) setChapError('');
                    }}
                    placeholder="1"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Chapter Title
                  </label>
                  <input
                    type="text"
                    value={chapTitle}
                    onChange={(e) => {
                      setChapTitle(e.target.value);
                      if (chapError) setChapError('');
                    }}
                    placeholder="e.g., Graph Algorithms"
                    maxLength={160}
                    autoFocus
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={chapNotes}
                  onChange={(e) => setChapNotes(e.target.value)}
                  placeholder="Key textbook sections, references..."
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setChapterModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  {editingChapter ? 'Save Chapter' : 'Add Chapter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Topic Edit Modal */}
      {editingTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setEditingTopic(null)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="topic-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden animate-ff-modal"
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <h2 id="topic-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
                Edit Topic
              </h2>
              <button
                type="button"
                onClick={() => setEditingTopic(null)}
                aria-label="Close"
                className="p-1 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTopicEdit} className="p-6 space-y-4">
              {topicEditError && (
                <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  {topicEditError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Topic Title
                </label>
                <input
                  type="text"
                  value={editTopicTitle}
                  onChange={(e) => {
                    setEditTopicTitle(e.target.value);
                    if (topicEditError) setTopicEditError('');
                  }}
                  maxLength={200}
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Notes (optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={editTopicNotes}
                  onChange={(e) => setEditTopicNotes(e.target.value)}
                  placeholder="Formulas, tricky edge cases..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTopic(null)}
                  className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Save Topic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteChapter)}
        title="Delete Chapter?"
        description={
          confirmDeleteChapter
            ? `Delete "${confirmDeleteChapter.title}" and all topics inside it?`
            : ''
        }
        confirmLabel="Delete Chapter"
        onCancel={() => setConfirmDeleteChapter(null)}
        onConfirm={() => {
          if (!confirmDeleteChapter) return;
          const title = confirmDeleteChapter.title;
          deleteChapter(confirmDeleteChapter.subjectId, confirmDeleteChapter.id);
          setConfirmDeleteChapter(null);
          showToast({ title: 'Chapter deleted', description: title });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteTopic)}
        title="Delete Topic?"
        description={
          confirmDeleteTopic
            ? `Remove "${confirmDeleteTopic.title}" from this syllabus chapter?`
            : ''
        }
        confirmLabel="Delete Topic"
        onCancel={() => setConfirmDeleteTopic(null)}
        onConfirm={() => {
          if (!confirmDeleteTopic) return;
          const title = confirmDeleteTopic.title;
          deleteTopic(confirmDeleteTopic.id);
          setConfirmDeleteTopic(null);
          showToast({ title: 'Topic deleted', description: title });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmBulkDelete)}
        title="Delete Selected Topics?"
        description={
          confirmBulkDelete
            ? `Permanently delete ${confirmBulkDelete.topicIds.length} selected topic${
                confirmBulkDelete.topicIds.length === 1 ? '' : 's'
              }?`
            : ''
        }
        confirmLabel="Delete Topics"
        onCancel={() => setConfirmBulkDelete(null)}
        onConfirm={() => {
          if (!confirmBulkDelete) return;
          const { chapterId, topicIds } = confirmBulkDelete;
          topicIds.forEach((id) => deleteTopic(id));
          setSelectedTopicsByChapter((prev) => ({ ...prev, [chapterId]: [] }));
          setConfirmBulkDelete(null);
          showToast({
            title: `${topicIds.length} topic${topicIds.length === 1 ? '' : 's'} deleted`,
          });
        }}
      />
    </div>
  );
};
