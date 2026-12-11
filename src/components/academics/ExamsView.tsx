import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Edit2,
  GraduationCap,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ExamRecord } from '../../types';
import {
  calculateChapterProgress,
  calculateExamPreparation,
} from '../../utils/academic';
import { formatDateKey } from '../../utils/analytics';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ExamModal } from './ExamModal';

type ExamTab = 'upcoming' | 'past';

export const ExamsView: React.FC = () => {
  const {
    exams,
    subjectRecords,
    chapters,
    topics,
    tasks,
    selectedExamId,
    setSelectedExamId,
    deleteExam,
    createRevisionTaskForChapter,
    toggleTask,
    startTimerForTask,
    addPlannedActivity,
    setActiveTab,
    openSubjectDetail,
  } = useApp();
  const { showToast } = useToast();

  const [tab, setTab] = useState<ExamTab>('upcoming');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ExamRecord | null>(null);

  const todayKey = formatDateKey(new Date());

  const activeExam = useMemo(
    () => (selectedExamId ? exams.find((e) => e.id === selectedExamId) || null : null),
    [selectedExamId, exams]
  );

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exams
      .filter((ex) => {
        const isPast = ex.examDate < todayKey;
        if (tab === 'upcoming' && isPast) return false;
        if (tab === 'past' && !isPast) return false;
        if (subjectFilter !== 'all' && ex.subjectId !== subjectFilter) return false;
        if (q) {
          const subj = subjectRecords.find((s) => s.id === ex.subjectId);
          const subjLabel = subj?.name || ex.subjectName;
          if (
            !ex.title.toLowerCase().includes(q) &&
            !subjLabel.toLowerCase().includes(q) &&
            !(ex.location && ex.location.toLowerCase().includes(q))
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) =>
        tab === 'upcoming'
          ? a.examDate.localeCompare(b.examDate)
          : b.examDate.localeCompare(a.examDate)
      );
  }, [exams, tab, subjectFilter, search, todayKey, subjectRecords]);

  const showTempFeedback = (msg: string) => {
    showToast({ title: msg, variant: 'success' });
  };

  // Exam Detail Page
  if (activeExam) {
    const subj = subjectRecords.find((s) => s.id === activeExam.subjectId);
    const subjLabel = subj?.name || activeExam.subjectName;
    const prep = calculateExamPreparation(activeExam, chapters, topics);

    const relatedTasks = tasks.filter(
      (t) =>
        t.examId === activeExam.id ||
        (t.subjectId === activeExam.subjectId &&
          t.chapterId &&
          activeExam.chapterIds.includes(t.chapterId))
    );

    const handleScheduleRevisionInPlanner = () => {
      addPlannedActivity(todayKey, {
        title: `Exam Prep: ${activeExam.title}`,
        subject: subjLabel,
        subjectId: activeExam.subjectId,
        startTime: '16:00',
        durationMinutes: 60,
        completed: false,
      });
      setActiveTab('planner');
    };

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
        <div className="space-y-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setSelectedExamId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Exams</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                {subj ? (
                  <button
                    onClick={() => openSubjectDetail(subj.id)}
                    className="font-medium text-neutral-800 dark:text-neutral-200 hover:underline underline-offset-4"
                  >
                    {subjLabel}
                  </button>
                ) : (
                  <span>{subjLabel}</span>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono">{activeExam.examDate}</span>
                {activeExam.startTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeExam.startTime}</span>
                  </>
                )}
                {activeExam.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{activeExam.location}</span>
                  </>
                )}
                {activeExam.maxMarks !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{activeExam.maxMarks} marks</span>
                  </>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {activeExam.title}
              </h1>
              {activeExam.notes && (
                <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
                  {activeExam.notes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                onClick={handleScheduleRevisionInPlanner}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[42px]"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Schedule in Planner</span>
              </button>
              <button
                onClick={() => {
                  setEditingExam(activeExam);
                  setModalOpen(true);
                }}
                className="p-2.5 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="Edit exam"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setConfirmDelete(activeExam)}
                className="p-2.5 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[42px] min-w-[42px] flex items-center justify-center"
                aria-label="Delete exam"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Readiness Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">Countdown</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {prep.countdownLabel}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">Preparation Readiness</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {prep.readinessPercentage}%
            </div>
            <div className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-neutral-950 dark:bg-white transition-all"
                style={{ width: `${prep.readinessPercentage}%` }}
              />
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">Chapters Ready</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {prep.completedChapters.length} / {prep.includedChapters.length}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-neutral-500">Topics Completed</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-950 dark:text-white mt-1">
              {prep.completedTopics} / {prep.totalTopics}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Syllabus Coverage Breakdown */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Incomplete Chapters ({prep.incompleteChapters.length})
                </h2>
                <span className="text-xs text-neutral-500">
                  Prioritize unfinished syllabus units
                </span>
              </div>

              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                {prep.includedChapters.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    No syllabus chapters linked to this exam yet. Click Edit to select chapters.
                  </div>
                ) : prep.incompleteChapters.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    All included syllabus chapters are 100% completed.
                  </div>
                ) : (
                  prep.incompleteChapters.map((chap) => {
                    const cp = calculateChapterProgress(chap.id, topics);
                    const hasTask = relatedTasks.some(
                      (t) => t.chapterId === chap.id && !t.completed
                    );

                    return (
                      <div
                        key={chap.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-sm font-medium text-neutral-950 dark:text-white">
                            {chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber} · ` : ''}
                            {chap.title}
                          </div>
                          <div className="text-xs text-neutral-500 font-mono tabular-nums">
                            {cp.completedTopics}/{cp.totalTopics} topics completed ({cp.percentage}%)
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            const created = createRevisionTaskForChapter(
                              activeExam.subjectId,
                              chap.id,
                              activeExam.id
                            );
                            if (created) {
                              showTempFeedback(`Added revision task "${created.title}" to My Tasks.`);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors shrink-0 min-h-[38px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{hasTask ? 'Add Another Revision' : 'Create Revision Task'}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {prep.completedChapters.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Completed Chapters ({prep.completedChapters.length})
                </h2>
                <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
                  {prep.completedChapters.map((chap) => {
                    const cp = calculateChapterProgress(chap.id, topics);
                    return (
                      <div key={chap.id} className="p-3.5 px-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                            {chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber} · ` : ''}
                            {chap.title}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-500">
                            {cp.completedTopics}/{cp.totalTopics} topics
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold text-neutral-950 dark:text-white">
                          100%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Linked Revision Tasks */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Revision Tasks ({relatedTasks.length})
            </h2>
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
              {relatedTasks.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500">
                  Use &ldquo;Create Revision Task&rdquo; on any incomplete chapter to add focused
                  revision sessions into My Tasks.
                </div>
              ) : (
                relatedTasks.map((t) => (
                  <div key={t.id} className="p-3.5 px-4 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        onClick={() => toggleTask(t.id)}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          t.completed
                            ? 'bg-neutral-950 border-neutral-950 text-white dark:bg-white dark:border-white dark:text-neutral-950'
                            : 'border-neutral-300 dark:border-neutral-700'
                        }`}
                      >
                        {t.completed && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`text-xs font-medium truncate ${
                            t.completed ? 'line-through text-neutral-400' : 'text-neutral-950 dark:text-white'
                          }`}
                        >
                          {t.title}
                        </div>
                        <div className="text-[11px] font-mono text-neutral-500 mt-0.5">
                          {t.estimatedDuration}m{t.deadline ? ` · Due ${t.deadline}` : ''}
                        </div>
                      </div>
                    </div>

                    {!t.completed && (
                      <button
                        onClick={() => startTimerForTask(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium border border-neutral-200 dark:border-neutral-800 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 shrink-0"
                      >
                        <Play className="w-3 h-3" />
                        <span>Focus</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <ExamModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingExam(null);
          }}
          examToEdit={editingExam}
        />

        <ConfirmDialog
          isOpen={Boolean(confirmDelete)}
          title={confirmDelete ? `Delete ${confirmDelete.title}?` : 'Delete Exam?'}
          description="This removes the scheduled exam from your Exam Planner."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => {
            if (!confirmDelete) return;
            const deletedTitle = confirmDelete.title;
            deleteExam(confirmDelete.id);
            setConfirmDelete(null);
            showToast({ title: 'Exam deleted', description: deletedTitle });
          }}
        />
      </div>
    );
  }

  // Main Exams List
  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Exam Planner
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Monitor exam countdowns, chapter readiness from real syllabus progress, and revision sprints.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingExam(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Schedule Exam</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
          <button
            onClick={() => setTab('upcoming')}
            className={`px-4 py-1.5 text-xs font-medium rounded transition-colors ${
              tab === 'upcoming'
                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Upcoming
          </button>
          <button
            onClick={() => setTab('past')}
            className={`px-4 py-1.5 text-xs font-medium rounded transition-colors ${
              tab === 'past'
                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 dark:text-neutral-400'
            }`}
          >
            Past
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 flex-1 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search exams..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter exams by subject"
            className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="all">All Subjects</option>
            {subjectRecords.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Exam Cards */}
      {filteredExams.length === 0 ? (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-3">
          <GraduationCap className="w-7 h-7 text-neutral-400 mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              {tab === 'upcoming' ? 'No upcoming exams' : 'No past exams'}
            </h2>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Schedule upcoming tests and link syllabus chapters to measure preparation readiness automatically.
            </p>
          </div>
          {tab === 'upcoming' && (
            <button
              onClick={() => {
                setEditingExam(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Schedule First Exam</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredExams.map((ex) => {
            const subj = subjectRecords.find((s) => s.id === ex.subjectId);
            const subjLabel = subj?.name || ex.subjectName;
            const prep = calculateExamPreparation(ex, chapters, topics);

            return (
              <div
                key={ex.id}
                className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 space-y-4 hover:border-neutral-400 dark:hover:border-neutral-600 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        {subjLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{ex.examDate}</span>
                      {ex.startTime && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{ex.startTime}</span>
                        </>
                      )}
                      {ex.location && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{ex.location}</span>
                        </>
                      )}
                      {ex.maxMarks !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{ex.maxMarks} marks</span>
                        </>
                      )}
                    </div>

                    <button
                      onClick={() => setSelectedExamId(ex.id)}
                      className="text-base sm:text-lg font-semibold text-neutral-950 dark:text-white hover:underline underline-offset-4 text-left block"
                    >
                      {ex.title}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-1 text-xs font-mono font-semibold border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white">
                      {prep.countdownLabel}
                    </span>
                    <button
                      onClick={() => {
                        setEditingExam(ex);
                        setModalOpen(true);
                      }}
                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                      aria-label="Edit exam"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDelete(ex)}
                      className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                      aria-label="Delete exam"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500">
                      Readiness ({prep.completedChapters.length}/{prep.includedChapters.length} chapters ·{' '}
                      {prep.completedTopics}/{prep.totalTopics} topics)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                      {prep.readinessPercentage}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                      style={{ width: `${prep.readinessPercentage}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-xs text-neutral-500 truncate pr-3">
                    {prep.incompleteChapters.length > 0
                      ? `${prep.incompleteChapters.length} chapter${
                          prep.incompleteChapters.length === 1 ? '' : 's'
                        } remaining`
                      : prep.includedChapters.length > 0
                      ? 'All chapters completed'
                      : 'No chapters attached'}
                  </div>
                  <button
                    onClick={() => setSelectedExamId(ex.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-950 dark:text-white hover:underline underline-offset-4 shrink-0"
                  >
                    <span>Exam Details</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ExamModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingExam(null);
        }}
        examToEdit={editingExam}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        title={confirmDelete ? `Delete ${confirmDelete.title}?` : 'Delete Exam?'}
        description="Remove this exam from your Exam Planner?"
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (!confirmDelete) return;
          const deletedTitle = confirmDelete.title;
          deleteExam(confirmDelete.id);
          setConfirmDelete(null);
          showToast({ title: 'Exam deleted', description: deletedTitle });
        }}
      />
    </div>
  );
};
