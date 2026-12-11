import {
  Flashcard,
  FlashcardRating,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  QuizQuestionAnswer,
  ReviewEvent,
  SyllabusChapter,
} from '../types';
import { formatDateKey } from './analytics';

const ALLOWED_HTML_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'p',
  'br',
  'div',
  'span',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'pre',
  'code',
  'blockquote',
  'a',
  'hr',
  'input',
  'label',
]);

const DANGEROUS_CONTENT_TAGS = ['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'textarea'];

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  // Block whitespace/control characters & dangerous schemes before parsing
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractYouTubeEmbedUrl(
  rawUrl: string
): { videoId: string; embedUrl: string; watchUrl: string } | null {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';

    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/')[2] || '';
      }
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;
    return {
      videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic, DOM-agnostic HTML allowlist sanitizer safe across Node.js & browser runtimes.
 * Strips dangerous elements, inline event handlers, style injection, and unsafe URI schemes.
 */
export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  let out = rawHtml;

  // 1. Remove dangerous tags AND their inner contents
  for (const tag of DANGEROUS_CONTENT_TAGS) {
    const pairRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi');
    const selfRe = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi');
    out = out.replace(pairRe, '').replace(selfRe, '');
  }

  // 2. Remove HTML comments
  out = out.replace(/<!--[\s\S]*?-->/g, '');

  // 3. Process remaining tags against allowlist & attribute allowlist
  out = out.replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag, rawAttrs) => {
    const tag = String(rawTag).toLowerCase();
    if (!ALLOWED_HTML_TAGS.has(tag)) {
      return '';
    }
    const isClosing = full.startsWith('</');
    if (isClosing) {
      if (tag === 'input' || tag === 'br' || tag === 'hr') return '';
      return `</${tag}>`;
    }

    if (tag === 'br' || tag === 'hr') {
      return `<${tag}>`;
    }

    if (tag === 'a') {
      const hrefMatch = String(rawAttrs).match(
        /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i
      );
      const rawHref = hrefMatch ? hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '' : '';
      const safeHref = sanitizeExternalUrl(rawHref);
      if (!safeHref) return '<span>';
      const escapedHref = safeHref.replace(/"/g, '&quot;');
      return `<a href="${escapedHref}" target="_blank" rel="noopener noreferrer">`;
    }

    if (tag === 'input') {
      const isCheckbox = /\btype\s*=\s*(?:"checkbox"|'checkbox'|checkbox)/i.test(String(rawAttrs));
      if (!isCheckbox) return '';
      const isChecked = /\bchecked(?:\s*=|\b)/i.test(String(rawAttrs));
      return `<input type="checkbox"${isChecked ? ' checked' : ''} data-checklist-item="true">`;
    }

    if (tag === 'li' || tag === 'div' || tag === 'p') {
      const hasChecklist = /\bdata-checklist\s*=\s*(?:"true"|'true')/i.test(String(rawAttrs));
      if (hasChecklist) return `<${tag} data-checklist="true">`;
    }

    return `<${tag}>`;
  });

  return out.trim();
}

export function stripHtmlToText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<(br|\/p|\/div|\/li|\/h1|\/h2|\/h3|\/pre|\/blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function scheduleNextFlashcardReview(
  card: Pick<Flashcard, 'reviewCount' | 'intervalDays' | 'easeFactor' | 'repetitionState'>,
  rating: FlashcardRating,
  now: Date = new Date()
): Pick<
  Flashcard,
  'lastReviewedAt' | 'nextReviewAt' | 'reviewCount' | 'repetitionState' | 'intervalDays' | 'easeFactor' | 'lastRating'
> {
  const nowIso = now.toISOString();
  const prevCount = Math.max(0, Number(card.reviewCount) || 0);
  const prevInterval = Math.max(0, Number(card.intervalDays) || 0);
  let ease = Number.isFinite(card.easeFactor) ? Number(card.easeFactor) : 2.5;
  ease = Math.min(3.2, Math.max(1.3, ease));

  let nextIntervalDays = 1;
  let nextState = card.repetitionState || 'new';

  if (rating === 'again') {
    nextIntervalDays = 0;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    nextState = 'learning';
    // Re-queue soon (10 minutes) so it stays due today
    const dueSoon = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
    return {
      lastReviewedAt: nowIso,
      nextReviewAt: dueSoon,
      reviewCount: prevCount + 1,
      repetitionState: nextState,
      intervalDays: 0,
      easeFactor: ease,
      lastRating: rating,
    };
  }

  if (rating === 'hard') {
    ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
    nextIntervalDays = prevInterval <= 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2));
    nextState = nextIntervalDays >= 14 && prevCount >= 3 ? 'review' : 'learning';
  } else if (rating === 'good') {
    if (prevCount === 0 || prevInterval <= 0) {
      nextIntervalDays = 1;
      nextState = 'learning';
    } else if (prevInterval === 1) {
      nextIntervalDays = 3;
      nextState = 'review';
    } else {
      nextIntervalDays = Math.max(2, Math.round(prevInterval * ease));
      nextState = nextIntervalDays >= 21 && prevCount + 1 >= 3 ? 'mastered' : 'review';
    }
  } else {
    // 'easy'
    ease = Math.min(3.2, Number((ease + 0.15).toFixed(2)));
    if (prevCount === 0 || prevInterval <= 0) {
      nextIntervalDays = 4;
      nextState = 'review';
    } else {
      nextIntervalDays = Math.max(4, Math.round(prevInterval * ease * 1.3));
      nextState = nextIntervalDays >= 14 && prevCount + 1 >= 2 ? 'mastered' : 'review';
    }
  }

  const nextDue = new Date(now.getTime() + nextIntervalDays * 24 * 60 * 60 * 1000);
  // Normalize due date to local start of target day so cards become due cleanly in Daily Revision
  nextDue.setHours(0, 0, 0, 0);

  return {
    lastReviewedAt: nowIso,
    nextReviewAt: nextDue.toISOString(),
    reviewCount: prevCount + 1,
    repetitionState: nextState,
    intervalDays: nextIntervalDays,
    easeFactor: ease,
    lastRating: rating,
  };
}

export interface DailyRevisionQueueSummary {
  overdue: Flashcard[];
  dueToday: Flashcard[];
  newCards: Flashcard[];
  introducedToday: Flashcard[];
  masteredCards: Flashcard[];
  totalDueCount: number;
  queueOrdered: Flashcard[];
}

export function getDailyRevisionQueue(
  cards: Flashcard[],
  reviewEvents: ReviewEvent[],
  now: Date = new Date()
): DailyRevisionQueueSummary {
  const todayKey = formatDateKey(now);
  const startOfToday = new Date(todayKey + 'T00:00:00');
  const endOfToday = new Date(todayKey + 'T23:59:59.999');

  const overdue: Flashcard[] = [];
  const dueToday: Flashcard[] = [];
  const newCards: Flashcard[] = [];
  const introducedToday: Flashcard[] = [];
  const masteredCards: Flashcard[] = [];

  for (const card of cards) {
    if (card.repetitionState === 'mastered') {
      masteredCards.push(card);
    }
    if (card.createdAt && formatDateKey(new Date(card.createdAt)) === todayKey) {
      introducedToday.push(card);
    }

    if (!card.nextReviewAt || card.reviewCount === 0) {
      newCards.push(card);
      continue;
    }

    const dueDate = new Date(card.nextReviewAt);
    if (dueDate.getTime() < startOfToday.getTime()) {
      overdue.push(card);
    } else if (dueDate.getTime() <= endOfToday.getTime() && dueDate.getTime() <= now.getTime() + 86400000) {
      // Due today (either scheduled for today start or later today like a 10m 'again' re-queue)
      if (dueDate.getTime() <= endOfToday.getTime()) {
        dueToday.push(card);
      }
    }
  }

  overdue.sort((a, b) => new Date(a.nextReviewAt || 0).getTime() - new Date(b.nextReviewAt || 0).getTime());
  dueToday.sort((a, b) => new Date(a.nextReviewAt || 0).getTime() - new Date(b.nextReviewAt || 0).getTime());
  newCards.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));

  const reviewedTodayIds = new Set(
    reviewEvents
      .filter((e) => formatDateKey(new Date(e.reviewedAt)) === todayKey)
      .map((e) => e.cardId)
  );
  // Ensure cards introduced today also include first-time reviewed cards created earlier if not duplicate
  void reviewedTodayIds;

  const queueOrdered = [...overdue, ...dueToday, ...newCards];

  return {
    overdue,
    dueToday,
    newCards,
    introducedToday,
    masteredCards,
    totalDueCount: overdue.length + dueToday.length + newCards.length,
    queueOrdered,
  };
}

export function scoreQuizAnswers(
  questions: QuizQuestion[],
  rawAnswers: Record<string, string>,
  shortAnswerDecisions: Record<string, boolean> = {}
): {
  answers: QuizQuestionAnswer[];
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
} {
  let totalMarks = 0;
  let obtainedMarks = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const answers: QuizQuestionAnswer[] = questions.map((q) => {
    const marks = Math.max(1, Number(q.marks) || 1);
    totalMarks += marks;
    const rawUserAns = (rawAnswers[q.id] ?? '').trim();

    if (!rawUserAns) {
      unansweredCount++;
      return {
        questionId: q.id,
        userAnswer: '',
        isCorrect: false,
        marksAwarded: 0,
      };
    }

    if (q.type === 'short_answer') {
      const hasDecision = Object.prototype.hasOwnProperty.call(shortAnswerDecisions, q.id);
      const isCorrect = hasDecision
        ? Boolean(shortAnswerDecisions[q.id])
        : rawUserAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      if (isCorrect) {
        correctCount++;
        obtainedMarks += marks;
      } else {
        incorrectCount++;
      }
      return {
        questionId: q.id,
        userAnswer: rawUserAns,
        isCorrect,
        marksAwarded: isCorrect ? marks : 0,
        needsSelfCheck: !hasDecision,
      };
    }

    const isCorrect = rawUserAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();
    if (isCorrect) {
      correctCount++;
      obtainedMarks += marks;
    } else {
      incorrectCount++;
    }
    return {
      questionId: q.id,
      userAnswer: rawUserAns,
      isCorrect,
      marksAwarded: isCorrect ? marks : 0,
    };
  });

  const percentage = totalMarks > 0 ? Math.round((obtainedMarks / totalMarks) * 100) : 0;

  return {
    answers,
    totalMarks,
    obtainedMarks,
    percentage,
    correctCount,
    incorrectCount,
    unansweredCount,
  };
}

export interface SubjectQuizAccuracy {
  subjectId: string;
  attemptsCount: number;
  avgPercentage: number;
  bestPercentage: number;
}

export interface WeakChapterQuizMetric {
  chapterId: string;
  chapterTitle: string;
  attemptsCount: number;
  avgPercentage: number;
}

export interface QuizAnalyticsSummary {
  totalAttempts: number;
  averagePercentage: number;
  bestPercentage: number;
  passedCount: number;
  passRate: number;
  recentAttempts: QuizAttempt[];
  accuracyBySubject: SubjectQuizAccuracy[];
  weakChapters: WeakChapterQuizMetric[];
}

export function calculateQuizAnalytics(
  attempts: QuizAttempt[],
  quizzes: Quiz[],
  chapters: SyllabusChapter[]
): QuizAnalyticsSummary {
  if (attempts.length === 0) {
    return {
      totalAttempts: 0,
      averagePercentage: 0,
      bestPercentage: 0,
      passedCount: 0,
      passRate: 0,
      recentAttempts: [],
      accuracyBySubject: [],
      weakChapters: [],
    };
  }

  const sorted = [...attempts].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  const totalAttempts = sorted.length;
  const sumPct = sorted.reduce((acc, a) => acc + (Number(a.percentage) || 0), 0);
  const averagePercentage = Math.round(sumPct / totalAttempts);
  const bestPercentage = sorted.reduce((max, a) => Math.max(max, Number(a.percentage) || 0), 0);
  const passedCount = sorted.filter((a) => a.passed).length;
  const passRate = Math.round((passedCount / totalAttempts) * 100);

  const quizMap = new Map(quizzes.map((q) => [q.id, q]));
  const chapMap = new Map(chapters.map((c) => [c.id, c]));

  const bySubject = new Map<string, { sum: number; count: number; best: number }>();
  const byChapter = new Map<string, { sum: number; count: number }>();

  for (const att of sorted) {
    const q = quizMap.get(att.quizId);
    const subjId = att.subjectId || q?.subjectId || 'unassigned';
    const curSubj = bySubject.get(subjId) || { sum: 0, count: 0, best: 0 };
    curSubj.sum += att.percentage;
    curSubj.count += 1;
    curSubj.best = Math.max(curSubj.best, att.percentage);
    bySubject.set(subjId, curSubj);

    const chapId = att.chapterId || q?.chapterId;
    if (chapId) {
      const curChap = byChapter.get(chapId) || { sum: 0, count: 0 };
      curChap.sum += att.percentage;
      curChap.count += 1;
      byChapter.set(chapId, curChap);
    }
  }

  const accuracyBySubject: SubjectQuizAccuracy[] = Array.from(bySubject.entries()).map(
    ([subjectId, stat]) => ({
      subjectId,
      attemptsCount: stat.count,
      avgPercentage: Math.round(stat.sum / stat.count),
      bestPercentage: stat.best,
    })
  );

  const weakChapters: WeakChapterQuizMetric[] = Array.from(byChapter.entries())
    .map(([chapterId, stat]) => ({
      chapterId,
      chapterTitle: chapMap.get(chapterId)?.title || 'Chapter',
      attemptsCount: stat.count,
      avgPercentage: Math.round(stat.sum / stat.count),
    }))
    .filter((w) => w.avgPercentage < 75)
    .sort((a, b) => a.avgPercentage - b.avgPercentage);

  return {
    totalAttempts,
    averagePercentage,
    bestPercentage,
    passedCount,
    passRate,
    recentAttempts: sorted.slice(0, 12),
    accuracyBySubject,
    weakChapters,
  };
}
