import {
  DayOfWeek,
  ExamRecord,
  SyllabusChapter,
  SyllabusTopic,
  TimetableEntry,
} from '../types';
import { formatDateKey } from './analytics';

export const DAYS_OF_WEEK: { id: DayOfWeek; label: string; short: string; jsDay: number }[] = [
  { id: 'monday', label: 'Monday', short: 'Mon', jsDay: 1 },
  { id: 'tuesday', label: 'Tuesday', short: 'Tue', jsDay: 2 },
  { id: 'wednesday', label: 'Wednesday', short: 'Wed', jsDay: 3 },
  { id: 'thursday', label: 'Thursday', short: 'Thu', jsDay: 4 },
  { id: 'friday', label: 'Friday', short: 'Fri', jsDay: 5 },
  { id: 'saturday', label: 'Saturday', short: 'Sat', jsDay: 6 },
  { id: 'sunday', label: 'Sunday', short: 'Sun', jsDay: 0 },
];

export function getDayOfWeekFromDate(date: Date): DayOfWeek {
  const jsDay = date.getDay();
  const match = DAYS_OF_WEEK.find((d) => d.jsDay === jsDay);
  return match ? match.id : 'monday';
}

export function timeStringToMinutes(timeStr: string): number {
  const [hStr, mStr] = (timeStr || '00:00').split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${startTime} – ${endTime}`;
}

export interface ChapterProgress {
  chapterId: string;
  totalTopics: number;
  completedTopics: number;
  learningTopics: number;
  notStartedTopics: number;
  percentage: number;
  isCompleted: boolean;
}

export function calculateChapterProgress(
  chapterId: string,
  topics: SyllabusTopic[]
): ChapterProgress {
  const chTopics = topics.filter((t) => t.chapterId === chapterId);
  const totalTopics = chTopics.length;
  const completedTopics = chTopics.filter((t) => t.status === 'completed').length;
  const learningTopics = chTopics.filter((t) => t.status === 'learning').length;
  const notStartedTopics = chTopics.filter((t) => t.status === 'not_started').length;
  const percentage = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;

  return {
    chapterId,
    totalTopics,
    completedTopics,
    learningTopics,
    notStartedTopics,
    percentage,
    isCompleted: totalTopics > 0 && completedTopics === totalTopics,
  };
}

export interface SubjectProgress {
  subjectId: string;
  totalChapters: number;
  completedChapters: number;
  totalTopics: number;
  completedTopics: number;
  learningTopics: number;
  percentage: number;
}

export function calculateSubjectProgress(
  subjectId: string,
  chapters: SyllabusChapter[],
  topics: SyllabusTopic[]
): SubjectProgress {
  const subjChapters = chapters.filter((c) => c.subjectId === subjectId);
  const subjTopics = topics.filter((t) => t.subjectId === subjectId);
  const completedChapters = subjChapters.filter(
    (c) => calculateChapterProgress(c.id, subjTopics).isCompleted
  ).length;
  const completedTopics = subjTopics.filter((t) => t.status === 'completed').length;
  const learningTopics = subjTopics.filter((t) => t.status === 'learning').length;

  let percentage = 0;
  if (subjTopics.length > 0) {
    percentage = Math.round((completedTopics / subjTopics.length) * 100);
  } else if (subjChapters.length > 0) {
    percentage = 0;
  }

  return {
    subjectId,
    totalChapters: subjChapters.length,
    completedChapters,
    totalTopics: subjTopics.length,
    completedTopics,
    learningTopics,
    percentage,
  };
}

export function calculateOverallSyllabusProgress(
  chapters: SyllabusChapter[],
  topics: SyllabusTopic[]
): {
  totalChapters: number;
  completedChapters: number;
  totalTopics: number;
  completedTopics: number;
  percentage: number;
} {
  const completedTopics = topics.filter((t) => t.status === 'completed').length;
  const completedChapters = chapters.filter(
    (c) => calculateChapterProgress(c.id, topics).isCompleted
  ).length;
  const percentage = topics.length > 0 ? Math.round((completedTopics / topics.length) * 100) : 0;

  return {
    totalChapters: chapters.length,
    completedChapters,
    totalTopics: topics.length,
    completedTopics,
    percentage,
  };
}

export interface ExamPreparationSummary {
  includedChapters: SyllabusChapter[];
  completedChapters: SyllabusChapter[];
  incompleteChapters: SyllabusChapter[];
  totalTopics: number;
  completedTopics: number;
  readinessPercentage: number;
  daysRemaining: number;
  isPast: boolean;
  countdownLabel: string;
}

export function calculateExamPreparation(
  exam: ExamRecord,
  chapters: SyllabusChapter[],
  topics: SyllabusTopic[],
  now: Date = new Date()
): ExamPreparationSummary {
  const todayKey = formatDateKey(now);
  const todayMid = new Date(todayKey + 'T00:00:00');
  const examMid = new Date(exam.examDate + 'T00:00:00');
  const diffDays = Math.round((examMid.getTime() - todayMid.getTime()) / (1000 * 60 * 60 * 24));
  const isPast = diffDays < 0;

  let countdownLabel = '';
  if (diffDays === 0) countdownLabel = 'Today';
  else if (diffDays === 1) countdownLabel = 'Tomorrow';
  else if (diffDays > 1) countdownLabel = `In ${diffDays} days`;
  else if (diffDays === -1) countdownLabel = 'Yesterday';
  else countdownLabel = `${Math.abs(diffDays)} days ago`;

  const chapterSet = new Set(exam.chapterIds || []);
  const includedChapters = chapters.filter(
    (c) => c.subjectId === exam.subjectId && chapterSet.has(c.id)
  );

  const completedChapters: SyllabusChapter[] = [];
  const incompleteChapters: SyllabusChapter[] = [];
  let totalTopics = 0;
  let completedTopics = 0;

  for (const ch of includedChapters) {
    const prog = calculateChapterProgress(ch.id, topics);
    totalTopics += prog.totalTopics;
    completedTopics += prog.completedTopics;
    if (prog.isCompleted) {
      completedChapters.push(ch);
    } else {
      incompleteChapters.push(ch);
    }
  }

  // Strictly from actual topic completion data (never from approaching dates).
  const readinessPercentage =
    totalTopics > 0
      ? Math.round((completedTopics / totalTopics) * 100)
      : includedChapters.length > 0
      ? 0
      : 0;

  return {
    includedChapters,
    completedChapters,
    incompleteChapters,
    totalTopics,
    completedTopics,
    readinessPercentage,
    daysRemaining: diffDays,
    isPast,
    countdownLabel,
  };
}

export function detectTimetableOverlaps(
  candidate: {
    id?: string;
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    recurring: boolean;
    specificDate?: string;
  },
  existingEntries: TimetableEntry[]
): TimetableEntry[] {
  const candStart = timeStringToMinutes(candidate.startTime);
  const candEnd = timeStringToMinutes(candidate.endTime);
  if (candEnd <= candStart) return [];

  return existingEntries.filter((entry) => {
    if (candidate.id && entry.id === candidate.id) return false;
    if (entry.dayOfWeek !== candidate.dayOfWeek) return false;

    // If both are non-recurring on different specific dates, they don't overlap
    if (!candidate.recurring && !entry.recurring) {
      if (candidate.specificDate && entry.specificDate && candidate.specificDate !== entry.specificDate) {
        return false;
      }
    }

    const eStart = timeStringToMinutes(entry.startTime);
    const eEnd = timeStringToMinutes(entry.endTime);
    return candStart < eEnd && candEnd > eStart;
  });
}

export function getClassesForDate(
  date: Date,
  entries: TimetableEntry[]
): TimetableEntry[] {
  const dayOfWeek = getDayOfWeekFromDate(date);
  const dateKey = formatDateKey(date);

  return entries
    .filter((entry) => {
      if (entry.recurring) return entry.dayOfWeek === dayOfWeek;
      return entry.specificDate === dateKey;
    })
    .sort((a, b) => timeStringToMinutes(a.startTime) - timeStringToMinutes(b.startTime));
}

export function getCurrentAndNextClass(
  entries: TimetableEntry[],
  now: Date = new Date()
): {
  todayClasses: TimetableEntry[];
  currentClass: TimetableEntry | null;
  nextClass: TimetableEntry | null;
} {
  const todayClasses = getClassesForDate(now, entries);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let currentClass: TimetableEntry | null = null;
  let nextClass: TimetableEntry | null = null;

  for (const cls of todayClasses) {
    const start = timeStringToMinutes(cls.startTime);
    const end = timeStringToMinutes(cls.endTime);
    if (nowMinutes >= start && nowMinutes < end) {
      currentClass = cls;
    } else if (start > nowMinutes && !nextClass) {
      nextClass = cls;
    }
  }

  return { todayClasses, currentClass, nextClass };
}
