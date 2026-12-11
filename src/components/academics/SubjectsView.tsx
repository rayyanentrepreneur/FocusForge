import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Edit2,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Layers,
  Play,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { SubjectRecord, TopicStatus } from '../../types';
import {
  calculateChapterProgress,
  calculateExamPreparation,
  calculateSubjectProgress,
} from '../../utils/academic';
import { formatDateKey, formatMinutesReadable } from '../../utils/analytics';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { SubjectModal } from './SubjectModal';

type SubjectSort = 'name' | 'progress_desc' | 'progress_asc' | 'chapters' | 'created';

export const SubjectsView: React.FC = () => {
  const {
    subjectRecords,
    chapters,
    topics,
    assignments,
    exams,
    sessions,
    notes,
    flashcardDecks,
    quizzes,
    studyMaterials,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedChapterId,
    setSelectedChapterId,
    deleteSubjectRecord,
    setActiveTab,
    openExamDetail,
    openNoteDetail,
    openDeckDetail,
    openQuizDetail,
    openMaterialDetail,
    addNote,
    addFlashcardDeck,
    addQuiz,
    setTopicStatus,
    createRevisionTaskForChapter,
    startTimerForSubject,
    setAssignmentStatus,
  } = useApp();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SubjectSort>('name');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<SubjectRecord | null>(null);

  const todayKey = formatDateKey(new Date());

  const enrichedSubjects = useMemo(() => {
    return subjectRecords.map((subj) => {
      const progress = calculateSubjectProgress(subj.id, chapters, topics);
      const pendingAssignmentsCount = assignments.filter(
        (a) => a.subjectId === subj.id && a.status !== 'submitted'
      ).length;
      const upcomingExamsCount = exams.filter(
        (e) => e.subjectId === subj.id && e.examDate >= todayKey
      ).length;
      const focusMinutes = sessions
        .filter(
          (s) =>
            s.mode === 'focus' &&
            (s.subjectId === subj.id || s.subject.toLowerCase() === subj.name.toLowerCase())
        )
        .reduce((sum, s) => sum + s.durationMinutes, 0);

      return {
        subject: subj,
        progress,
        pendingAssignmentsCount,
        upcomingExamsCount,
        focusMinutes,
      };
    });
  }, [subjectRecords, chapters, topics, assignments, exams, sessions, todayKey]);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enrichedSubjects.filter(({ subject }) => {
      if (!q) return true;
      return (
        subject.name.toLowerCase().includes(q) ||
        (subject.code && subject.code.toLowerCase().includes(q)) ||
        (subject.teacherName && subject.teacherName.toLowerCase().includes(q)) ||
        (subject.description && subject.description.toLowerCase().includes(q))
      );
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'progress_desc':
          return b.progress.percentage - a.progress.percentage;
        case 'progress_asc':
          return a.progress.percentage - b.progress.percentage;
        case 'chapters':
          return b.progress.totalChapters - a.progress.totalChapters;
        case 'created':
          return new Date(b.subject.createdAt).getTime() - new Date(a.subject.createdAt).getTime();
        case 'name':
        default:
          return a.subject.name.localeCompare(b.subject.name);
      }
    });

    return list;
  }, [enrichedSubjects, search, sortBy]);

  const activeSubject = useMemo(
    () => (selectedSubjectId ? subjectRecords.find((s) => s.id === selectedSubjectId) || null : null),
    [selectedSubjectId, subjectRecords]
  );

  const activeChapter = useMemo(
    () =>
      activeSubject && selectedChapterId
        ? chapters.find((c) => c.id === selectedChapterId && c.subjectId === activeSubject.id) || null
        : null,
    [activeSubject, selectedChapterId, chapters]
  );

  // Chapter Detail Workspace View
  if (activeSubject && activeChapter) {
    const chProg = calculateChapterProgress(activeChapter.id, topics);
    const chapTopics = topics.filter((t) => t.chapterId === activeChapter.id);
    const chapNotes = notes.filter((n) => n.chapterId === activeChapter.id);
    const chapDecks = flashcardDecks.filter((d) => d.chapterId === activeChapter.id);
    const chapQuizzes = quizzes.filter((q) => q.chapterId === activeChapter.id);
    const chapMaterials = studyMaterials.filter((m) => m.chapterId === activeChapter.id);
    const chapLabel =
      activeChapter.chapterNumber !== undefined
        ? `Ch ${activeChapter.chapterNumber} · ${activeChapter.title}`
        : activeChapter.title;

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
        <div className="space-y-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setSelectedChapterId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {activeSubject.name}</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs text-neutral-500 font-mono">
                {activeSubject.name}
                {activeChapter.chapterNumber !== undefined
                  ? ` · Chapter ${activeChapter.chapterNumber}`
                  : ''}
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {activeChapter.title}
              </h1>
              {activeChapter.notes && (
                <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
                  {activeChapter.notes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() =>
                  startTimerForSubject(activeSubject.name, activeSubject.id, activeChapter.id)
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Focus Chapter</span>
              </button>
              <button
                onClick={() => {
                  createRevisionTaskForChapter(activeSubject.id, activeChapter.id);
                  showToast({ title: 'Revision task created', variant: 'success' });
                  setActiveTab('tasks');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Revision Task</span>
              </button>
              <button
                onClick={() => setActiveTab('syllabus')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Edit Syllabus</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chapter Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-5 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
          <div className="p-4">
            <div className="text-xs text-neutral-500">Completion</div>
            <div className="text-xl font-semibold font-mono tabular-nums mt-1">{chProg.percentage}%</div>
            <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
              {chProg.completedTopics}/{chProg.totalTopics} topics
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-neutral-500">Notes</div>
            <div className="text-xl font-semibold font-mono tabular-nums mt-1">{chapNotes.length}</div>
          </div>
          <div className="p-4">
            <div className="text-xs text-neutral-500">Flashcard Decks</div>
            <div className="text-xl font-semibold font-mono tabular-nums mt-1">{chapDecks.length}</div>
          </div>
          <div className="p-4">
            <div className="text-xs text-neutral-500">Quizzes</div>
            <div className="text-xl font-semibold font-mono tabular-nums mt-1">{chapQuizzes.length}</div>
          </div>
          <div className="p-4 col-span-2 sm:col-span-1">
            <div className="text-xs text-neutral-500">Materials</div>
            <div className="text-xl font-semibold font-mono tabular-nums mt-1">{chapMaterials.length}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Topics List */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Topics ({chapTopics.length})
              </h2>
              <button
                onClick={() => setActiveTab('syllabus')}
                className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                Manage in Syllabus
              </button>
            </div>
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
              {chapTopics.length === 0 ? (
                <div className="p-6 text-xs text-neutral-500 text-center">
                  No syllabus topics added to {chapLabel} yet.
                </div>
              ) : (
                chapTopics.map((tp) => (
                  <div key={tp.id} className="p-3.5 px-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-medium ${
                          tp.status === 'completed'
                            ? 'line-through text-neutral-400'
                            : 'text-neutral-950 dark:text-white'
                        }`}
                      >
                        {tp.title}
                      </div>
                      {tp.notes && (
                        <div className="text-[11px] text-neutral-500 mt-0.5">{tp.notes}</div>
                      )}
                    </div>
                    <select
                      value={tp.status}
                      onChange={(e) => setTopicStatus(tp.id, e.target.value as TopicStatus)}
                      aria-label={`Status for ${tp.title}`}
                      className="px-2 py-1 text-[11px] bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded"
                    >
                      <option value="not_started">Not Started</option>
                      <option value="learning">Learning</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Linked Learning Resources */}
          <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Chapter Notes */}
            <section className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                  <StickyNote className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Notes ({chapNotes.length})</span>
                </div>
                <button
                  onClick={() => {
                    const created = addNote({
                      title: `${activeChapter.title} Notes`,
                      subjectId: activeSubject.id,
                      chapterId: activeChapter.id,
                    });
                    openNoteDetail(created.id);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Note</span>
                </button>
              </div>
              {chapNotes.length === 0 ? (
                <p className="text-xs text-neutral-500">No notes linked to this chapter.</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {chapNotes.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => openNoteDetail(n.id)}
                      className="w-full py-2 text-left text-xs hover:underline underline-offset-4 truncate block text-neutral-900 dark:text-neutral-100"
                    >
                      {n.title}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Chapter Flashcards */}
            <section className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                  <Layers className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Flashcard Decks ({chapDecks.length})</span>
                </div>
                <button
                  onClick={() => {
                    const created = addFlashcardDeck({
                      title: `${activeChapter.title} Deck`,
                      subjectId: activeSubject.id,
                      chapterId: activeChapter.id,
                    });
                    openDeckDetail(created.id);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Deck</span>
                </button>
              </div>
              {chapDecks.length === 0 ? (
                <p className="text-xs text-neutral-500">No decks linked to this chapter.</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {chapDecks.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => openDeckDetail(d.id)}
                      className="w-full py-2 text-left text-xs hover:underline underline-offset-4 truncate block text-neutral-900 dark:text-neutral-100"
                    >
                      {d.title}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Chapter Quizzes */}
            <section className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                  <HelpCircle className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Quizzes ({chapQuizzes.length})</span>
                </div>
                <button
                  onClick={() => {
                    const created = addQuiz({
                      title: `${activeChapter.title} Practice Quiz`,
                      subjectId: activeSubject.id,
                      chapterId: activeChapter.id,
                    });
                    openQuizDetail(created.id);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Quiz</span>
                </button>
              </div>
              {chapQuizzes.length === 0 ? (
                <p className="text-xs text-neutral-500">No quizzes linked to this chapter.</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {chapQuizzes.map((q) => (
                    <button
                      key={q.id}
                      onClick={() => openQuizDetail(q.id)}
                      className="w-full py-2 text-left text-xs hover:underline underline-offset-4 truncate block text-neutral-900 dark:text-neutral-100"
                    >
                      {q.title}
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Chapter Materials */}
            <section className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
                  <FolderOpen className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Materials ({chapMaterials.length})</span>
                </div>
                <button
                  onClick={() => setActiveTab('materials')}
                  className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  Library
                </button>
              </div>
              {chapMaterials.length === 0 ? (
                <p className="text-xs text-neutral-500">No materials linked to this chapter.</p>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {chapMaterials.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => openMaterialDetail(m.id)}
                      className="w-full py-2 text-left text-xs hover:underline underline-offset-4 truncate block text-neutral-900 dark:text-neutral-100"
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  // Subject Detail View
  if (activeSubject) {
    const progress = calculateSubjectProgress(activeSubject.id, chapters, topics);
    const subjChapters = chapters
      .filter((c) => c.subjectId === activeSubject.id)
      .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999));

    const pendingAssignments = assignments
      .filter((a) => a.subjectId === activeSubject.id && a.status !== 'submitted')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const upcomingExams = exams
      .filter((e) => e.subjectId === activeSubject.id && e.examDate >= todayKey)
      .sort((a, b) => a.examDate.localeCompare(b.examDate));

    const relatedSessions = sessions
      .filter(
        (s) =>
          s.mode === 'focus' &&
          (s.subjectId === activeSubject.id ||
            s.subject.toLowerCase() === activeSubject.name.toLowerCase())
      )
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

    const totalFocusMinutes = relatedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

    // Recent real activity feed derived from subject entities
    const recentActivity: { id: string; label: string; meta: string; timestamp: string }[] = [];
    relatedSessions.slice(0, 4).forEach((s) => {
      recentActivity.push({
        id: `act-s-${s.id}`,
        label: `Completed ${s.durationMinutes}m focus session${s.taskTitle ? ` on ${s.taskTitle}` : ''}`,
        meta: 'Focus Session',
        timestamp: s.endTime || s.startTime,
      });
    });
    assignments
      .filter((a) => a.subjectId === activeSubject.id)
      .slice(0, 4)
      .forEach((a) => {
        recentActivity.push({
          id: `act-a-${a.id}`,
          label: `${a.status === 'submitted' ? 'Submitted' : 'Assignment'}: ${a.title}`,
          meta: `Due ${a.dueDate}`,
          timestamp: a.updatedAt,
        });
      });
    topics
      .filter((t) => t.subjectId === activeSubject.id && t.status === 'completed')
      .slice(0, 4)
      .forEach((t) => {
        recentActivity.push({
          id: `act-t-${t.id}`,
          label: `Completed topic: ${t.title}`,
          meta: 'Syllabus',
          timestamp: t.updatedAt,
        });
      });
    recentActivity.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
        {/* Back + Header */}
        <div className="space-y-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setSelectedSubjectId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Subjects</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                {activeSubject.code && (
                  <span className="font-mono font-medium text-neutral-800 dark:text-neutral-200">
                    {activeSubject.code}
                  </span>
                )}
                {activeSubject.code && activeSubject.teacherName && <span aria-hidden="true">·</span>}
                {activeSubject.teacherName && <span>{activeSubject.teacherName}</span>}
                {(activeSubject.code || activeSubject.teacherName) && <span aria-hidden="true">·</span>}
                <span className="font-mono">
                  Created {new Date(activeSubject.createdAt).toLocaleDateString()}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {activeSubject.name}
              </h1>
              {activeSubject.description && (
                <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl leading-relaxed">
                  {activeSubject.description}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={() => startTimerForSubject(activeSubject.name, activeSubject.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Focus</span>
              </button>
              <button
                onClick={() => setActiveTab('syllabus')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Manage Syllabus</span>
              </button>
              <button
                onClick={() => {
                  setEditingSubject(activeSubject);
                  setModalOpen(true);
                }}
                className="p-2.5 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="Edit subject"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setConfirmDeleteSubject(activeSubject)}
                className="p-2.5 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="Delete subject"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Metrics Strip */}
        <section>
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
            <div className="p-4 sm:p-5">
              <div className="text-xs text-neutral-500">Syllabus Completion</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {progress.percentage}%
              </div>
              <div className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-neutral-950 dark:bg-white transition-all"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-neutral-500">Chapters Completed</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {progress.completedChapters} / {progress.totalChapters}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                {progress.completedTopics} / {progress.totalTopics} topics
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-neutral-500">Pending Assignments</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {pendingAssignments.length}
              </div>
              <div className="text-[11px] text-neutral-500 mt-1">Active coursework</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-neutral-500">Total Study Focus</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
                {formatMinutesReadable(totalFocusMinutes)}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                {relatedSessions.length} session{relatedSessions.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>
        </section>

        {/* Detail Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left: Chapters & Related Focus Sessions */}
          <div className="lg:col-span-7 space-y-8">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Chapters ({subjChapters.length})
                </h2>
                <button
                  onClick={() => setActiveTab('syllabus')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  <span>Edit in Syllabus</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {subjChapters.length === 0 ? (
                  <div className="p-6 text-center space-y-3">
                    <p className="text-xs text-neutral-500">
                      No chapters added to this subject yet.
                    </p>
                    <button
                      onClick={() => setActiveTab('syllabus')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Chapters</span>
                    </button>
                  </div>
                ) : (
                  subjChapters.map((chap) => {
                    const chProg = calculateChapterProgress(chap.id, topics);
                    return (
                      <button
                        key={chap.id}
                        onClick={() => setSelectedChapterId(chap.id)}
                        className="w-full text-left p-4 flex items-center justify-between gap-4 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-neutral-950 dark:text-white truncate">
                            {chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber} · ` : ''}
                            {chap.title}
                          </div>
                          <div className="text-xs text-neutral-500 font-mono tabular-nums mt-0.5">
                            {chProg.completedTopics}/{chProg.totalTopics} topics completed
                            {chProg.learningTopics > 0 ? ` · ${chProg.learningTopics} learning` : ''}
                          </div>
                        </div>
                        <div className="w-28 shrink-0 space-y-1 text-right">
                          <span className="text-xs font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                            {chProg.percentage}%
                          </span>
                          <div className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-neutral-950 dark:bg-white"
                              style={{ width: `${chProg.percentage}%` }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* Related Study Sessions */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Related Study Sessions
                </h2>
                <button
                  onClick={() => setActiveTab('history')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  <span>Full history</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {relatedSessions.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    No focus sessions recorded for {activeSubject.name} yet.
                  </div>
                ) : (
                  relatedSessions.slice(0, 6).map((s) => (
                    <div key={s.id} className="p-3.5 px-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-neutral-950 dark:text-white truncate">
                          {s.taskTitle || 'Focused Study Session'}
                        </div>
                        <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                          {new Date(s.startTime).toLocaleDateString()} ·{' '}
                          {new Date(s.startTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      <div className="text-xs font-mono tabular-nums font-semibold text-neutral-950 dark:text-white shrink-0">
                        {formatMinutesReadable(s.durationMinutes)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Subject Learning Workspace Resources */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Learning Resources
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    label: 'Notes',
                    items: notes.filter((n) => n.subjectId === activeSubject.id),
                    onOpen: openNoteDetail,
                    onViewAll: () => setActiveTab('notes'),
                  },
                  {
                    label: 'Flashcard Decks',
                    items: flashcardDecks.filter((d) => d.subjectId === activeSubject.id),
                    onOpen: openDeckDetail,
                    onViewAll: () => setActiveTab('flashcards'),
                  },
                  {
                    label: 'Quizzes',
                    items: quizzes.filter((q) => q.subjectId === activeSubject.id),
                    onOpen: openQuizDetail,
                    onViewAll: () => setActiveTab('quizzes'),
                  },
                  {
                    label: 'Materials',
                    items: studyMaterials.filter((m) => m.subjectId === activeSubject.id),
                    onOpen: openMaterialDetail,
                    onViewAll: () => setActiveTab('materials'),
                  },
                ].map((group) => (
                  <div
                    key={group.label}
                    className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-neutral-950 dark:text-white">
                        {group.label} ({group.items.length})
                      </span>
                      <button
                        onClick={group.onViewAll}
                        className="text-[11px] text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                      >
                        Open
                      </button>
                    </div>
                    {group.items.length === 0 ? (
                      <div className="text-[11px] text-neutral-500">None linked yet.</div>
                    ) : (
                      <div className="space-y-1">
                        {group.items.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            onClick={() => group.onOpen(item.id)}
                            className="w-full text-left text-xs text-neutral-800 dark:text-neutral-200 hover:underline underline-offset-4 truncate block"
                          >
                            {item.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right: Pending Assignments, Upcoming Exams, Recent Activity */}
          <div className="lg:col-span-5 space-y-8">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-neutral-500" />
                  <span>Pending Assignments</span>
                </h2>
                <button
                  onClick={() => setActiveTab('assignments')}
                  className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  Open Assignments
                </button>
              </div>
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {pendingAssignments.length === 0 ? (
                  <div className="p-5 text-xs text-neutral-500 text-center">
                    All assignments for this subject are caught up.
                  </div>
                ) : (
                  pendingAssignments.map((a) => (
                    <div key={a.id} className="p-3.5 px-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-neutral-950 dark:text-white truncate">
                          {a.title}
                        </div>
                        <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                          Due {a.dueDate} · {a.priority} · {a.status.replace('_', ' ')}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setAssignmentStatus(a.id, 'submitted');
                          showToast({ title: 'Assignment marked submitted', description: a.title, variant: 'success' });
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors shrink-0"
                      >
                        Mark Submitted
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-neutral-500" />
                  <span>Upcoming Exams</span>
                </h2>
                <button
                  onClick={() => setActiveTab('exams')}
                  className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                >
                  Open Exams
                </button>
              </div>
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {upcomingExams.length === 0 ? (
                  <div className="p-5 text-xs text-neutral-500 text-center">
                    No upcoming exams scheduled for this subject.
                  </div>
                ) : (
                  upcomingExams.map((ex) => {
                    const prep = calculateExamPreparation(ex, chapters, topics);
                    return (
                      <button
                        key={ex.id}
                        onClick={() => openExamDetail(ex.id)}
                        className="w-full text-left p-3.5 px-4 flex items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-900/50 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-neutral-950 dark:text-white truncate">
                            {ex.title}
                          </div>
                          <div className="text-[11px] text-neutral-500 font-mono mt-0.5">
                            {ex.examDate} · {prep.countdownLabel}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-mono font-semibold text-neutral-950 dark:text-white">
                            {prep.readinessPercentage}% ready
                          </div>
                          <div className="text-[11px] text-neutral-500 font-mono">
                            {prep.completedChapters.length}/{prep.includedChapters.length} ch
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-neutral-500" />
                <span>Recent Activity</span>
              </h2>
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {recentActivity.length === 0 ? (
                  <div className="p-5 text-xs text-neutral-500 text-center">
                    No recent activity recorded yet.
                  </div>
                ) : (
                  recentActivity.slice(0, 6).map((act) => (
                    <div key={act.id} className="p-3.5 px-4 space-y-0.5">
                      <div className="text-xs text-neutral-900 dark:text-neutral-100">
                        {act.label}
                      </div>
                      <div className="text-[11px] text-neutral-500 font-mono">
                        {act.meta} · {new Date(act.timestamp).toLocaleDateString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>

        <SubjectModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingSubject(null);
          }}
          subjectToEdit={editingSubject}
        />

        <ConfirmDialog
          isOpen={Boolean(confirmDeleteSubject)}
          title={confirmDeleteSubject ? `Delete ${confirmDeleteSubject.name}?` : 'Delete Subject?'}
          description="This permanently removes the subject along with its syllabus chapters, topics, assignments, scheduled classes, and exams. Historical focus logs remain preserved."
          confirmLabel="Delete Subject"
          onCancel={() => setConfirmDeleteSubject(null)}
          onConfirm={() => {
            if (!confirmDeleteSubject) return;
            const deletedName = confirmDeleteSubject.name;
            deleteSubjectRecord(confirmDeleteSubject.id);
            setConfirmDeleteSubject(null);
            showToast({ title: 'Subject deleted', description: deletedName });
          }}
        />
      </div>
    );
  }

  // Main Subjects Directory
  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Subjects
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Organize your courses, instructors, syllabus progress, and subject-level study metrics.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingSubject(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search subjects by name, code, or teacher..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
          />
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SubjectSort)}
          aria-label="Sort subjects"
          className="px-3.5 py-2.5 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 focus:outline-none min-h-[42px]"
        >
          <option value="name">Sort: Name (A–Z)</option>
          <option value="progress_desc">Sort: Progress (High–Low)</option>
          <option value="progress_asc">Sort: Progress (Low–High)</option>
          <option value="chapters">Sort: Most Chapters</option>
          <option value="created">Sort: Recently Created</option>
        </select>
      </div>

      {/* Subjects List */}
      {filteredSubjects.length === 0 ? (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-4">
          <BookOpen className="w-7 h-7 text-neutral-400 mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              {subjectRecords.length === 0 ? 'No academic subjects yet' : 'No matching subjects'}
            </h2>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              {subjectRecords.length === 0
                ? 'Add your subjects to track chapters, assignments, class timings, and exam readiness in one unified workspace.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
          {subjectRecords.length === 0 && (
            <button
              onClick={() => {
                setEditingSubject(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Subject</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSubjects.map(
            ({ subject, progress, pendingAssignmentsCount, upcomingExamsCount, focusMinutes }) => (
              <div
                key={subject.id}
                className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 flex flex-col justify-between gap-5 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      onClick={() => setSelectedSubjectId(subject.id)}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <div className="text-base font-semibold text-neutral-950 dark:text-white truncate group-hover:underline underline-offset-4">
                        {subject.name}
                      </div>
                      <div className="text-xs text-neutral-500 mt-0.5 truncate">
                        {[subject.code, subject.teacherName].filter(Boolean).join(' · ') ||
                          'No course code or teacher set'}
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => {
                          setEditingSubject(subject);
                          setModalOpen(true);
                        }}
                        className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                        aria-label={`Edit ${subject.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteSubject(subject)}
                        className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded"
                        aria-label={`Delete ${subject.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {subject.description && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                      {subject.description}
                    </p>
                  )}

                  {/* Progress */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-500">
                        {progress.completedChapters} / {progress.totalChapters} chapters
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                        {progress.percentage}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                        style={{ width: `${progress.percentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-neutral-500 font-mono truncate">
                    {pendingAssignmentsCount} due · {upcomingExamsCount} exam
                    {upcomingExamsCount === 1 ? '' : 's'} · {formatMinutesReadable(focusMinutes)}
                  </div>
                  <button
                    onClick={() => setSelectedSubjectId(subject.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-950 dark:text-white hover:underline underline-offset-4 shrink-0"
                  >
                    <span>Details</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      <SubjectModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSubject(null);
        }}
        subjectToEdit={editingSubject}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteSubject)}
        title={confirmDeleteSubject ? `Delete ${confirmDeleteSubject.name}?` : 'Delete Subject?'}
        description="This removes its chapters, topics, assignments, timetable entries, and exams. Past focus history entries remain saved."
        confirmLabel="Delete Subject"
        onCancel={() => setConfirmDeleteSubject(null)}
        onConfirm={() => {
          if (!confirmDeleteSubject) return;
          const deletedName = confirmDeleteSubject.name;
          deleteSubjectRecord(confirmDeleteSubject.id);
          setConfirmDeleteSubject(null);
          showToast({ title: 'Subject deleted', description: deletedName });
        }}
      />
    </div>
  );
};
