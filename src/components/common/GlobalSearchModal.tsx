import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Layers,
  ListChecks,
  Play,
  Search,
  StickyNote,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatMinutesReadable } from '../../utils/analytics';
import { stripHtmlToText } from '../../utils/learning';

interface SearchEntry {
  key: string;
  section: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  strikethrough?: boolean;
  onSelect: () => void;
  quickFocus?: () => void;
}

export const GlobalSearchModal: React.FC = () => {
  const {
    globalSearchOpen,
    setGlobalSearchOpen,
    tasks,
    sessions,
    dailyPlans,
    subjectRecords,
    chapters,
    topics,
    assignments,
    timetable,
    exams,
    notes,
    flashcardDecks,
    quizzes,
    studyMaterials,
    setActiveTab,
    openSubjectDetail,
    openChapterDetail,
    openExamDetail,
    openNoteDetail,
    openDeckDetail,
    openQuizDetail,
    openMaterialDetail,
    startTimerForTask,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (globalSearchOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [globalSearchOpen]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();

    const matchedSubjects = (q
      ? subjectRecords.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.code && s.code.toLowerCase().includes(q)) ||
            (s.teacherName && s.teacherName.toLowerCase().includes(q))
        )
      : subjectRecords
    ).slice(0, q ? 5 : 3);

    const matchedNotes = (q
      ? notes.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            (n.plainText || stripHtmlToText(n.contentHtml)).toLowerCase().includes(q) ||
            n.tags.some((tag) => tag.toLowerCase().includes(q))
        )
      : notes
    ).slice(0, q ? 5 : 3);

    const matchedDecks = (q
      ? flashcardDecks.filter(
          (d) =>
            d.title.toLowerCase().includes(q) ||
            (d.description && d.description.toLowerCase().includes(q)) ||
            d.tags.some((tag) => tag.toLowerCase().includes(q))
        )
      : flashcardDecks
    ).slice(0, q ? 4 : 2);

    const matchedQuizzes = (q
      ? quizzes.filter(
          (qz) =>
            qz.title.toLowerCase().includes(q) ||
            (qz.description && qz.description.toLowerCase().includes(q))
        )
      : quizzes
    ).slice(0, q ? 4 : 2);

    const matchedMaterials = (q
      ? studyMaterials.filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            (m.description && m.description.toLowerCase().includes(q)) ||
            (m.fileName && m.fileName.toLowerCase().includes(q))
        )
      : studyMaterials
    ).slice(0, q ? 4 : 2);

    const matchedAssignments = (q
      ? assignments.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.subjectName.toLowerCase().includes(q) ||
            (a.description && a.description.toLowerCase().includes(q))
        )
      : assignments
    ).slice(0, q ? 5 : 3);

    const matchedExams = (q
      ? exams.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.subjectName.toLowerCase().includes(q) ||
            (e.location && e.location.toLowerCase().includes(q))
        )
      : exams
    ).slice(0, q ? 4 : 2);

    const matchedChapters = (q
      ? chapters.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            (c.notes && c.notes.toLowerCase().includes(q))
        )
      : chapters
    ).slice(0, q ? 4 : 2);

    const matchedTopics = (q
      ? topics.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.notes && t.notes.toLowerCase().includes(q))
        )
      : topics
    ).slice(0, q ? 4 : 2);

    const matchedTimetable = (q
      ? timetable.filter(
          (tt) =>
            tt.subjectName.toLowerCase().includes(q) ||
            (tt.location && tt.location.toLowerCase().includes(q)) ||
            (tt.teacherName && tt.teacherName.toLowerCase().includes(q))
        )
      : timetable
    ).slice(0, q ? 4 : 2);

    const matchedTasks = (q
      ? tasks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.subject.toLowerCase().includes(q) ||
            (t.description && t.description.toLowerCase().includes(q))
        )
      : tasks
    ).slice(0, q ? 5 : 4);

    const matchedPlans = (q
      ? dailyPlans.filter(
          (p) =>
            p.date.includes(q) ||
            (p.notes && p.notes.toLowerCase().includes(q)) ||
            p.activities.some(
              (a) => a.title.toLowerCase().includes(q) || a.subject.toLowerCase().includes(q)
            )
        )
      : dailyPlans
    ).slice(0, q ? 3 : 2);

    const matchedSessions = (q
      ? sessions.filter(
          (s) =>
            s.subject.toLowerCase().includes(q) ||
            (s.taskTitle && s.taskTitle.toLowerCase().includes(q)) ||
            (s.notes && s.notes.toLowerCase().includes(q))
        )
      : sessions
    ).slice(0, q ? 4 : 2);

    const entries: SearchEntry[] = [];

    matchedSubjects.forEach((s) =>
      entries.push({
        key: `subj-${s.id}`,
        section: 'Subjects',
        title: s.name,
        subtitle: [s.code, s.teacherName].filter(Boolean).join(' · ') || undefined,
        badge: 'Subject',
        icon: BookOpen,
        onSelect: () => {
          openSubjectDetail(s.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedNotes.forEach((n) =>
      entries.push({
        key: `note-${n.id}`,
        section: 'Learning Workspace',
        title: n.title,
        badge: 'Note',
        icon: StickyNote,
        onSelect: () => {
          openNoteDetail(n.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedDecks.forEach((d) =>
      entries.push({
        key: `deck-${d.id}`,
        section: 'Learning Workspace',
        title: d.title,
        badge: 'Flashcards',
        icon: Layers,
        onSelect: () => {
          openDeckDetail(d.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedQuizzes.forEach((qz) =>
      entries.push({
        key: `quiz-${qz.id}`,
        section: 'Learning Workspace',
        title: qz.title,
        badge: 'Quiz',
        icon: HelpCircle,
        onSelect: () => {
          openQuizDetail(qz.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedMaterials.forEach((m) =>
      entries.push({
        key: `mat-${m.id}`,
        section: 'Learning Workspace',
        title: m.title,
        badge: m.type.toUpperCase(),
        icon: FolderOpen,
        onSelect: () => {
          openMaterialDetail(m.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedAssignments.forEach((a) =>
      entries.push({
        key: `assign-${a.id}`,
        section: 'Assignments',
        title: a.title,
        subtitle: `${a.subjectName} · Due ${a.dueDate} · ${a.status.replace('_', ' ')}`,
        icon: FileText,
        onSelect: () => {
          setActiveTab('assignments');
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedExams.forEach((ex) =>
      entries.push({
        key: `exam-${ex.id}`,
        section: 'Exams',
        title: ex.title,
        subtitle: `${ex.subjectName} · ${ex.examDate}`,
        icon: GraduationCap,
        onSelect: () => {
          openExamDetail(ex.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedChapters.forEach((ch) =>
      entries.push({
        key: `chap-${ch.id}`,
        section: 'Syllabus',
        title: `${ch.chapterNumber !== undefined ? `Ch ${ch.chapterNumber}: ` : ''}${ch.title}`,
        badge: 'Chapter',
        icon: ListChecks,
        onSelect: () => {
          openChapterDetail(ch.subjectId, ch.id);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedTopics.forEach((tp) =>
      entries.push({
        key: `topic-${tp.id}`,
        section: 'Syllabus',
        title: tp.title,
        badge: tp.status.replace('_', ' '),
        icon: ListChecks,
        onSelect: () => {
          openChapterDetail(tp.subjectId, tp.chapterId);
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedTimetable.forEach((tt) =>
      entries.push({
        key: `tt-${tt.id}`,
        section: 'Timetable',
        title: tt.subjectName,
        subtitle: `${tt.dayOfWeek} · ${tt.startTime}–${tt.endTime}${tt.location ? ` · ${tt.location}` : ''}`,
        icon: CalendarClock,
        onSelect: () => {
          setActiveTab('timetable');
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedTasks.forEach((task) =>
      entries.push({
        key: `task-${task.id}`,
        section: 'Tasks',
        title: task.title,
        subtitle: `${task.subject} · ${task.estimatedDuration}m · ${task.priority}`,
        icon: CheckCircle2,
        strikethrough: task.completed,
        onSelect: () => {
          setActiveTab('tasks');
          setGlobalSearchOpen(false);
        },
        quickFocus: !task.completed
          ? () => {
              startTimerForTask(task);
              setGlobalSearchOpen(false);
            }
          : undefined,
      })
    );

    matchedPlans.forEach((plan) =>
      entries.push({
        key: `plan-${plan.id}`,
        section: 'Study Plans',
        title: plan.date,
        subtitle: `${plan.activities.length} planned block${plan.activities.length === 1 ? '' : 's'}${plan.notes ? ` · ${plan.notes}` : ''}`,
        badge: `Goal ${formatMinutesReadable(plan.goalMinutes)}`,
        icon: Calendar,
        onSelect: () => {
          setActiveTab('planner');
          setGlobalSearchOpen(false);
        },
      })
    );

    matchedSessions.forEach((session) =>
      entries.push({
        key: `sess-${session.id}`,
        section: 'Focus Sessions',
        title: session.taskTitle || `${session.subject} Focus`,
        subtitle: `${session.subject} · ${session.startTime.split('T')[0]}`,
        badge: `${session.durationMinutes}m`,
        icon: Clock,
        onSelect: () => {
          setActiveTab('history');
          setGlobalSearchOpen(false);
        },
      })
    );

    return entries;
  }, [
    query,
    subjectRecords,
    notes,
    flashcardDecks,
    quizzes,
    studyMaterials,
    assignments,
    exams,
    chapters,
    topics,
    timetable,
    tasks,
    dailyPlans,
    sessions,
    openSubjectDetail,
    openNoteDetail,
    openDeckDetail,
    openQuizDetail,
    openMaterialDetail,
    openExamDetail,
    openChapterDetail,
    setActiveTab,
    setGlobalSearchOpen,
    startTimerForTask,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const activeEl = itemRefs.current[selectedIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!globalSearchOpen) return null;

  const grouped: { section: string; items: { entry: SearchEntry; flatIndex: number }[] }[] = [];
  sections.forEach((entry, idx) => {
    const last = grouped[grouped.length - 1];
    if (!last || last.section !== entry.section) {
      grouped.push({ section: entry.section, items: [{ entry, flatIndex: idx }] });
    } else {
      last.items.push({ entry, flatIndex: idx });
    }
  });

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (sections.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % sections.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + sections.length) % sections.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = sections[selectedIndex] || sections[0];
      target?.onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 px-4 bg-black/50"
      onClick={() => setGlobalSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-xl overflow-hidden animate-ff-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <Search className="w-4 h-4 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Search notes, flashcards, quizzes, materials, subjects, tasks..."
            className="w-full bg-transparent text-sm text-neutral-950 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none"
          />
          <button
            onClick={() => setGlobalSearchOpen(false)}
            className="p-1 text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[65vh] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800/80">
          {sections.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No subjects, syllabus items, assignments, exams, or tasks match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.section} className="p-3">
                <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                  {group.section}
                </div>
                <div className="space-y-1">
                  {group.items.map(({ entry, flatIndex }) => {
                    const Icon = entry.icon;
                    const isSelected = flatIndex === selectedIndex;
                    return (
                      <div
                        key={entry.key}
                        ref={(el) => {
                          itemRefs.current[flatIndex] = el;
                        }}
                        onMouseEnter={() => setSelectedIndex(flatIndex)}
                        className={`flex items-center justify-between gap-3 px-2 py-2 rounded-md transition-colors ${
                          isSelected
                            ? 'bg-neutral-100 dark:bg-neutral-900'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/70'
                        }`}
                      >
                        <button
                          onClick={entry.onSelect}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                        >
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              entry.strikethrough
                                ? 'text-neutral-400'
                                : 'text-neutral-500 dark:text-neutral-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-medium truncate ${
                                entry.strikethrough
                                  ? 'line-through text-neutral-400'
                                  : 'text-neutral-950 dark:text-neutral-100'
                              }`}
                            >
                              {entry.title}
                            </div>
                            {entry.subtitle && (
                              <div className="text-[11px] text-neutral-500 truncate">
                                {entry.subtitle}
                              </div>
                            )}
                          </div>
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          {entry.badge && (
                            <span className="text-[11px] text-neutral-500 font-mono capitalize">
                              {entry.badge}
                            </span>
                          )}
                          {entry.quickFocus && (
                            <button
                              onClick={entry.quickFocus}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-neutral-200 dark:border-neutral-700 rounded hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors"
                            >
                              <Play className="w-3 h-3" />
                              <span>Focus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 flex items-center justify-between text-[11px] text-neutral-500">
          <span>↑↓ to navigate · Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
};
