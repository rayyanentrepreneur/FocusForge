import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  DocumentReference,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Assignment,
  DailyPlan,
  ExamRecord,
  Flashcard,
  FlashcardDeck,
  FocusSession,
  NoteRecord,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  ReviewEvent,
  StudyMaterial,
  SubjectRecord,
  SyllabusChapter,
  SyllabusTopic,
  Task,
  TimetableEntry,
  UserSettings,
} from '../types';
import { sanitizeExternalUrl, sanitizeRichHtml, stripHtmlToText } from '../utils/learning';

export type SyncActionType =
  | 'UPSERT_TASK'
  | 'DELETE_TASK'
  | 'UPSERT_SESSION'
  | 'DELETE_SESSION'
  | 'UPSERT_DAILY_PLAN'
  | 'DELETE_DAILY_PLAN'
  | 'UPSERT_SUBJECT'
  | 'DELETE_SUBJECT'
  | 'UPSERT_CHAPTER'
  | 'DELETE_CHAPTER'
  | 'UPSERT_TOPIC'
  | 'DELETE_TOPIC'
  | 'UPSERT_ASSIGNMENT'
  | 'DELETE_ASSIGNMENT'
  | 'UPSERT_TIMETABLE'
  | 'DELETE_TIMETABLE'
  | 'UPSERT_EXAM'
  | 'DELETE_EXAM'
  | 'UPSERT_NOTE'
  | 'DELETE_NOTE'
  | 'UPSERT_DECK'
  | 'DELETE_DECK'
  | 'UPSERT_CARD'
  | 'DELETE_CARD'
  | 'UPSERT_REVIEW_EVENT'
  | 'UPSERT_QUIZ'
  | 'DELETE_QUIZ'
  | 'UPSERT_QUIZ_QUESTION'
  | 'DELETE_QUIZ_QUESTION'
  | 'UPSERT_QUIZ_ATTEMPT'
  | 'DELETE_QUIZ_ATTEMPT'
  | 'UPSERT_MATERIAL'
  | 'DELETE_MATERIAL'
  | 'UPDATE_SETTINGS';

export interface SyncQueueItem {
  id: string;
  timestamp: number;
  type: SyncActionType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any;
}

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

const QUEUE_STORAGE_KEY = 'focusforge_offline_sync_queue_v1';
const MIGRATION_KEY_PREFIX = 'focusforge_migrated_uid_';
const ACADEMIC_MIGRATION_KEY_PREFIX = 'focusforge_academic_migrated_uid_';
const LEARNING_MIGRATION_KEY_PREFIX = 'focusforge_learning_migrated_uid_';

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val.trim() : fallback;
  return s.slice(0, maxLen);
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function sanitizeId(id: string): string {
  const cleaned = (id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `id_${Date.now()}`;
}

export function getStoredSyncQueue(): SyncQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch (e) {
    console.error('Failed to save sync queue:', e);
  }
}

export function enqueueSyncAction(type: SyncActionType, payload: unknown): SyncQueueItem {
  const item: SyncQueueItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    timestamp: Date.now(),
    type,
    payload,
  };
  const queue = getStoredSyncQueue();
  queue.push(item);
  saveSyncQueue(queue);
  return item;
}

export function removeQueueItems(idsToRemove: string[]): void {
  const set = new Set(idsToRemove);
  const queue = getStoredSyncQueue().filter((item) => !set.has(item.id));
  saveSyncQueue(queue);
}

export function clearSyncQueue(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(QUEUE_STORAGE_KEY);
}

export function isNetworkOrOfflineError(err: unknown): boolean {
  if (!err) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('failed to get document') ||
    msg.includes('client is offline') ||
    msg.includes('could not reach')
  );
}

function buildTaskPayload(userId: string, task: Task): Record<string, unknown> {
  const safeId = sanitizeId(task.id);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(task.title, 200, 'Untitled Task') || 'Untitled Task',
    subject: clampString(task.subject, 60, 'General Study') || 'General Study',
    priority: ['low', 'medium', 'high'].includes(task.priority) ? task.priority : 'medium',
    estimatedDuration: clampNumber(task.estimatedDuration, 1, 1440, 25),
    completed: Boolean(task.completed),
    createdAt: clampString(task.createdAt, 50, new Date().toISOString()),
    updatedAt: new Date().toISOString().slice(0, 50),
  };

  if (task.description && task.description.trim()) {
    data.description = clampString(task.description, 1000);
  }
  if (task.subjectId) data.subjectId = sanitizeId(task.subjectId);
  if (task.chapterId) data.chapterId = sanitizeId(task.chapterId);
  if (task.assignmentId) data.assignmentId = sanitizeId(task.assignmentId);
  if (task.examId) data.examId = sanitizeId(task.examId);
  if (task.taskType && ['study', 'assignment', 'revision'].includes(task.taskType)) {
    data.taskType = task.taskType;
  }
  if (task.deadline) data.deadline = clampString(task.deadline, 30);
  if (task.plannedDate) data.plannedDate = clampString(task.plannedDate, 30);
  if (Array.isArray(task.subtasks) && task.subtasks.length > 0) {
    data.subtasks = task.subtasks.slice(0, 30).map((st) => ({
      id: sanitizeId(st.id || `sub_${Date.now()}`),
      title: clampString(st.title, 150, 'Subtask'),
      completed: Boolean(st.completed),
    }));
  }
  if (task.recurrence && ['none', 'daily', 'weekdays', 'weekly'].includes(task.recurrence)) {
    data.recurrence = task.recurrence;
  }
  if (task.completedAt) data.completedAt = clampString(task.completedAt, 50);
  return data;
}

function buildSubjectPayload(userId: string, subject: SubjectRecord): Record<string, unknown> {
  const safeId = sanitizeId(subject.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    name: clampString(subject.name, 80, 'Untitled Subject') || 'Untitled Subject',
    createdAt: clampString(subject.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (subject.code && subject.code.trim()) data.code = clampString(subject.code, 24);
  if (subject.teacherName && subject.teacherName.trim()) {
    data.teacherName = clampString(subject.teacherName, 80);
  }
  if (subject.description && subject.description.trim()) {
    data.description = clampString(subject.description, 1000);
  }
  return data;
}

function buildChapterPayload(userId: string, chapter: SyllabusChapter): Record<string, unknown> {
  const safeId = sanitizeId(chapter.id);
  const safeSubjId = sanitizeId(chapter.subjectId);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    subjectId: safeSubjId,
    title: clampString(chapter.title, 160, 'Untitled Chapter') || 'Untitled Chapter',
    createdAt: clampString(chapter.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (chapter.chapterNumber !== undefined && chapter.chapterNumber !== null) {
    data.chapterNumber = clampNumber(chapter.chapterNumber, 0, 500, 1);
  }
  if (chapter.notes && chapter.notes.trim()) data.notes = clampString(chapter.notes, 2000);
  return data;
}

function buildTopicPayload(userId: string, topic: SyllabusTopic): Record<string, unknown> {
  const safeId = sanitizeId(topic.id);
  const safeSubjId = sanitizeId(topic.subjectId);
  const safeChapId = sanitizeId(topic.chapterId);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    subjectId: safeSubjId,
    chapterId: safeChapId,
    title: clampString(topic.title, 200, 'Untitled Topic') || 'Untitled Topic',
    status: ['not_started', 'learning', 'completed'].includes(topic.status)
      ? topic.status
      : 'not_started',
    createdAt: clampString(topic.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (topic.notes && topic.notes.trim()) data.notes = clampString(topic.notes, 1000);
  return data;
}

function buildAssignmentPayload(userId: string, a: Assignment): Record<string, unknown> {
  const safeId = sanitizeId(a.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(a.title, 200, 'Untitled Assignment') || 'Untitled Assignment',
    subjectId: sanitizeId(a.subjectId),
    subjectName: clampString(a.subjectName, 80, 'Subject') || 'Subject',
    dueDate: clampString(a.dueDate, 30, new Date().toISOString().split('T')[0]),
    priority: ['low', 'medium', 'high'].includes(a.priority) ? a.priority : 'medium',
    status: ['not_started', 'in_progress', 'submitted'].includes(a.status)
      ? a.status
      : 'not_started',
    estimatedDuration: clampNumber(a.estimatedDuration, 1, 1440, 30),
    createdAt: clampString(a.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (a.description && a.description.trim()) data.description = clampString(a.description, 2000);
  if (a.chapterId) data.chapterId = sanitizeId(a.chapterId);
  if (a.topicId) data.topicId = sanitizeId(a.topicId);
  if (a.linkedTaskId) data.linkedTaskId = sanitizeId(a.linkedTaskId);
  return data;
}

function buildTimetablePayload(userId: string, entry: TimetableEntry): Record<string, unknown> {
  const safeId = sanitizeId(entry.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const validDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    subjectId: sanitizeId(entry.subjectId),
    subjectName: clampString(entry.subjectName, 80, 'Subject') || 'Subject',
    dayOfWeek: validDays.includes(entry.dayOfWeek) ? entry.dayOfWeek : 'monday',
    startTime: clampString(entry.startTime, 10, '09:00'),
    endTime: clampString(entry.endTime, 10, '10:00'),
    recurring: Boolean(entry.recurring),
    createdAt: clampString(entry.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (entry.teacherName && entry.teacherName.trim()) {
    data.teacherName = clampString(entry.teacherName, 80);
  }
  if (entry.location && entry.location.trim()) data.location = clampString(entry.location, 100);
  if (entry.specificDate) data.specificDate = clampString(entry.specificDate, 30);
  if (entry.notes && entry.notes.trim()) data.notes = clampString(entry.notes, 1000);
  return data;
}

function buildExamPayload(userId: string, exam: ExamRecord): Record<string, unknown> {
  const safeId = sanitizeId(exam.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(exam.title, 200, 'Examination') || 'Examination',
    subjectId: sanitizeId(exam.subjectId),
    subjectName: clampString(exam.subjectName, 80, 'Subject') || 'Subject',
    examDate: clampString(exam.examDate, 30, new Date().toISOString().split('T')[0]),
    chapterIds: Array.isArray(exam.chapterIds)
      ? exam.chapterIds.slice(0, 100).map((cid) => sanitizeId(cid))
      : [],
    createdAt: clampString(exam.createdAt, 50, nowIso),
    updatedAt: nowIso,
  };
  if (exam.startTime && exam.startTime.trim()) data.startTime = clampString(exam.startTime, 10);
  if (exam.maxMarks !== undefined && exam.maxMarks !== null && Number.isFinite(Number(exam.maxMarks))) {
    data.maxMarks = clampNumber(exam.maxMarks, 1, 10000, 100);
  }
  if (exam.location && exam.location.trim()) data.location = clampString(exam.location, 120);
  if (exam.notes && exam.notes.trim()) data.notes = clampString(exam.notes, 2000);
  return data;
}

function buildNotePayload(userId: string, note: NoteRecord): Record<string, unknown> {
  const safeId = sanitizeId(note.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const cleanHtml = sanitizeRichHtml(note.contentHtml || '').slice(0, 60000);
  const cleanPlain = (note.plainText || stripHtmlToText(cleanHtml)).slice(0, 40000);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(note.title, 200, 'Untitled Note') || 'Untitled Note',
    contentHtml: cleanHtml,
    plainText: cleanPlain,
    tags: Array.isArray(note.tags)
      ? note.tags.slice(0, 20).map((t) => clampString(t, 40)).filter(Boolean)
      : [],
    pinned: Boolean(note.pinned),
    favorite: Boolean(note.favorite),
    createdAt: clampString(note.createdAt, 50, nowIso),
    updatedAt: clampString(note.updatedAt, 50, nowIso),
  };
  if (note.subjectId) data.subjectId = sanitizeId(note.subjectId);
  if (note.chapterId) data.chapterId = sanitizeId(note.chapterId);
  if (note.topicId) data.topicId = sanitizeId(note.topicId);
  return data;
}

function buildFlashcardDeckPayload(userId: string, deck: FlashcardDeck): Record<string, unknown> {
  const safeId = sanitizeId(deck.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(deck.title, 160, 'Untitled Deck') || 'Untitled Deck',
    tags: Array.isArray(deck.tags)
      ? deck.tags.slice(0, 20).map((t) => clampString(t, 40)).filter(Boolean)
      : [],
    createdAt: clampString(deck.createdAt, 50, nowIso),
    updatedAt: clampString(deck.updatedAt, 50, nowIso),
  };
  if (deck.description && deck.description.trim()) {
    data.description = clampString(deck.description, 1000);
  }
  if (deck.subjectId) data.subjectId = sanitizeId(deck.subjectId);
  if (deck.chapterId) data.chapterId = sanitizeId(deck.chapterId);
  if (deck.cardCount !== undefined && deck.cardCount !== null) {
    data.cardCount = clampNumber(deck.cardCount, 0, 5000, 0);
  }
  return data;
}

function buildFlashcardPayload(userId: string, card: Flashcard): Record<string, unknown> {
  const safeId = sanitizeId(card.id);
  const safeDeckId = sanitizeId(card.deckId);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    deckId: safeDeckId,
    front: clampString(card.front, 4000, 'Question') || 'Question',
    back: clampString(card.back, 4000, 'Answer') || 'Answer',
    orderIndex: clampNumber(card.orderIndex, 0, 5000, 0),
    reviewCount: clampNumber(card.reviewCount, 0, 100000, 0),
    repetitionState: ['new', 'learning', 'review', 'mastered'].includes(card.repetitionState)
      ? card.repetitionState
      : 'new',
    intervalDays: clampNumber(card.intervalDays, 0, 36500, 0),
    easeFactor: clampNumber(card.easeFactor, 1.3, 3.5, 2.5),
    createdAt: clampString(card.createdAt, 50, nowIso),
    updatedAt: clampString(card.updatedAt, 50, nowIso),
  };
  if (card.subjectId) data.subjectId = sanitizeId(card.subjectId);
  if (card.chapterId) data.chapterId = sanitizeId(card.chapterId);
  if (card.explanation && card.explanation.trim()) {
    data.explanation = clampString(card.explanation, 4000);
  }
  if (card.imageUrl) {
    const safeUrl = sanitizeExternalUrl(card.imageUrl);
    if (safeUrl) data.imageUrl = safeUrl.slice(0, 1024);
  }
  if (card.imageStoragePath) data.imageStoragePath = clampString(card.imageStoragePath, 500);
  if (card.difficulty && ['easy', 'medium', 'hard'].includes(card.difficulty)) {
    data.difficulty = card.difficulty;
  }
  if (card.lastReviewedAt) data.lastReviewedAt = clampString(card.lastReviewedAt, 50);
  if (card.nextReviewAt) data.nextReviewAt = clampString(card.nextReviewAt, 50);
  if (card.lastRating && ['again', 'hard', 'good', 'easy'].includes(card.lastRating)) {
    data.lastRating = card.lastRating;
  }
  return data;
}

function buildReviewEventPayload(userId: string, ev: ReviewEvent): Record<string, unknown> {
  const safeId = sanitizeId(ev.id);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    deckId: sanitizeId(ev.deckId),
    cardId: sanitizeId(ev.cardId),
    rating: ['again', 'hard', 'good', 'easy'].includes(ev.rating) ? ev.rating : 'good',
    reviewedAt: clampString(ev.reviewedAt, 50, new Date().toISOString()),
  };
  if (ev.subjectId) data.subjectId = sanitizeId(ev.subjectId);
  if (ev.chapterId) data.chapterId = sanitizeId(ev.chapterId);
  return data;
}

function buildQuizPayload(userId: string, quiz: Quiz): Record<string, unknown> {
  const safeId = sanitizeId(quiz.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(quiz.title, 200, 'Untitled Quiz') || 'Untitled Quiz',
    passingPercentage: clampNumber(quiz.passingPercentage, 0, 100, 60),
    createdAt: clampString(quiz.createdAt, 50, nowIso),
    updatedAt: clampString(quiz.updatedAt, 50, nowIso),
  };
  if (quiz.description && quiz.description.trim()) {
    data.description = clampString(quiz.description, 1500);
  }
  if (quiz.subjectId) data.subjectId = sanitizeId(quiz.subjectId);
  if (quiz.chapterId) data.chapterId = sanitizeId(quiz.chapterId);
  if (quiz.topicId) data.topicId = sanitizeId(quiz.topicId);
  if (quiz.timeLimitMinutes && quiz.timeLimitMinutes >= 1) {
    data.timeLimitMinutes = clampNumber(quiz.timeLimitMinutes, 1, 600, 15);
  }
  if (quiz.questionCount !== undefined && quiz.questionCount !== null) {
    data.questionCount = clampNumber(quiz.questionCount, 0, 500, 0);
  }
  return data;
}

function buildQuizQuestionPayload(userId: string, q: QuizQuestion): Record<string, unknown> {
  const safeId = sanitizeId(q.id);
  const safeQuizId = sanitizeId(q.quizId);
  const nowIso = new Date().toISOString().slice(0, 50);
  const qType = ['multiple_choice', 'true_false', 'short_answer'].includes(q.type)
    ? q.type
    : 'multiple_choice';
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    quizId: safeQuizId,
    type: qType,
    prompt: clampString(q.prompt, 3000, 'Question') || 'Question',
    options: Array.isArray(q.options)
      ? q.options.slice(0, 10).map((opt) => clampString(opt, 500))
      : [],
    correctAnswer: clampString(q.correctAnswer, 2000, 'Answer') || 'Answer',
    marks: clampNumber(q.marks, 1, 1000, 1),
    orderIndex: clampNumber(q.orderIndex, 0, 500, 0),
    createdAt: clampString(q.createdAt, 50, nowIso),
    updatedAt: clampString(q.updatedAt, 50, nowIso),
  };
  if (q.explanation && q.explanation.trim()) {
    data.explanation = clampString(q.explanation, 3000);
  }
  if (q.difficulty && ['easy', 'medium', 'hard'].includes(q.difficulty)) {
    data.difficulty = q.difficulty;
  }
  return data;
}

function buildQuizAttemptPayload(userId: string, att: QuizAttempt): Record<string, unknown> {
  const safeId = sanitizeId(att.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    quizId: sanitizeId(att.quizId),
    quizTitle: clampString(att.quizTitle, 200, 'Quiz') || 'Quiz',
    answers: Array.isArray(att.answers)
      ? att.answers.slice(0, 200).map((a) => ({
          questionId: sanitizeId(a.questionId),
          userAnswer: clampString(a.userAnswer, 2000),
          markedForReview: Boolean(a.markedForReview),
          isCorrect: Boolean(a.isCorrect),
          marksAwarded: clampNumber(a.marksAwarded, 0, 1000, 0),
          ...(a.needsSelfCheck ? { needsSelfCheck: true } : {}),
        }))
      : [],
    totalMarks: clampNumber(att.totalMarks, 0, 100000, 0),
    obtainedMarks: clampNumber(att.obtainedMarks, 0, 100000, 0),
    percentage: clampNumber(att.percentage, 0, 100, 0),
    passed: Boolean(att.passed),
    correctCount: clampNumber(att.correctCount, 0, 500, 0),
    incorrectCount: clampNumber(att.incorrectCount, 0, 500, 0),
    unansweredCount: clampNumber(att.unansweredCount, 0, 500, 0),
    timeTakenSeconds: clampNumber(att.timeTakenSeconds, 0, 86400, 0),
    startedAt: clampString(att.startedAt, 50, nowIso),
    completedAt: clampString(att.completedAt, 50, nowIso),
  };
  if (att.subjectId) data.subjectId = sanitizeId(att.subjectId);
  if (att.chapterId) data.chapterId = sanitizeId(att.chapterId);
  if (att.topicId) data.topicId = sanitizeId(att.topicId);
  return data;
}

function buildStudyMaterialPayload(userId: string, m: StudyMaterial): Record<string, unknown> {
  const safeId = sanitizeId(m.id);
  const nowIso = new Date().toISOString().slice(0, 50);
  const safeUrl = sanitizeExternalUrl(m.url) || 'https://focusforge0.xyz/';
  const matType = ['pdf', 'image', 'document', 'youtube', 'link'].includes(m.type)
    ? m.type
    : 'link';
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    title: clampString(m.title, 200, 'Study Material') || 'Study Material',
    type: matType,
    url: safeUrl.slice(0, 2048),
    pinned: Boolean(m.pinned),
    createdAt: clampString(m.createdAt, 50, nowIso),
    updatedAt: clampString(m.updatedAt, 50, nowIso),
  };
  if (m.description && m.description.trim()) {
    data.description = clampString(m.description, 1500);
  }
  if (m.subjectId) data.subjectId = sanitizeId(m.subjectId);
  if (m.chapterId) data.chapterId = sanitizeId(m.chapterId);
  if (m.topicId) data.topicId = sanitizeId(m.topicId);
  if (m.storagePath) data.storagePath = clampString(m.storagePath, 500);
  if (m.fileName) data.fileName = clampString(m.fileName, 260);
  if (m.fileSizeBytes !== undefined && m.fileSizeBytes !== null) {
    data.fileSizeBytes = clampNumber(m.fileSizeBytes, 0, 26214400, 0);
  }
  if (m.mimeType) data.mimeType = clampString(m.mimeType, 120);
  return data;
}

function buildSessionPayload(userId: string, session: FocusSession): Record<string, unknown> {
  const safeId = sanitizeId(session.id);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    startTime: clampString(session.startTime, 50, new Date().toISOString()),
    endTime: clampString(session.endTime, 50, new Date().toISOString()),
    durationMinutes: clampNumber(session.durationMinutes, 0, 1440, 25),
    subject: clampString(session.subject, 60, 'General Study') || 'General Study',
    completed: Boolean(session.completed),
    mode: ['focus', 'short_break', 'long_break'].includes(session.mode) ? session.mode : 'focus',
    distractions: Array.isArray(session.distractions)
      ? session.distractions.slice(0, 100).map((d) => ({
          id: sanitizeId(d.id || `d_${Date.now()}`),
          timestamp: clampString(d.timestamp, 50, new Date().toISOString()),
          note: d.note ? clampString(d.note, 200) : '',
        }))
      : [],
  };

  if (session.subjectId) data.subjectId = sanitizeId(session.subjectId);
  if (session.chapterId) data.chapterId = sanitizeId(session.chapterId);
  if (session.taskId) data.taskId = clampString(session.taskId, 128);
  if (session.taskTitle) data.taskTitle = clampString(session.taskTitle, 200);
  if (
    session.learningResourceType &&
    ['note', 'deck', 'quiz', 'material'].includes(session.learningResourceType)
  ) {
    data.learningResourceType = session.learningResourceType;
  }
  if (session.learningResourceId) {
    data.learningResourceId = sanitizeId(session.learningResourceId);
  }
  if (session.learningResourceTitle) {
    data.learningResourceTitle = clampString(session.learningResourceTitle, 200);
  }
  if (session.notes && session.notes.trim()) data.notes = clampString(session.notes, 2000);
  return data;
}

function buildDailyPlanPayload(userId: string, plan: DailyPlan): Record<string, unknown> {
  const safeId = sanitizeId(plan.id || plan.date);
  const data: Record<string, unknown> = {
    id: safeId,
    userId,
    date: clampString(plan.date, 30) || new Date().toISOString().split('T')[0],
    goalMinutes: clampNumber(plan.goalMinutes, 1, 1440, 120),
    activities: Array.isArray(plan.activities)
      ? plan.activities.slice(0, 50).map((act) => ({
          id: sanitizeId(act.id || `act_${Date.now()}`),
          title: clampString(act.title, 200, 'Study Block'),
          subject: clampString(act.subject, 60, 'General Study'),
          ...(act.subjectId ? { subjectId: sanitizeId(act.subjectId) } : {}),
          startTime: clampString(act.startTime, 10, '09:00'),
          durationMinutes: clampNumber(act.durationMinutes, 5, 600, 25),
          ...(act.taskId ? { taskId: clampString(act.taskId, 128) } : {}),
          completed: Boolean(act.completed),
        }))
      : [],
    updatedAt: new Date().toISOString().slice(0, 50),
  };

  if (plan.notes && plan.notes.trim()) {
    data.notes = clampString(plan.notes, 1000);
  }
  return data;
}

async function commitRefsBatchDelete(refs: DocumentReference[]): Promise<void> {
  const CHUNK_SIZE = 450;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + CHUNK_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

async function deleteChapterNestedFromFirestore(
  userId: string,
  subjectId: string,
  chapterId: string
): Promise<void> {
  const safeSubj = sanitizeId(subjectId);
  const safeChap = sanitizeId(chapterId);
  const topicsSnap = await getDocs(
    query(
      collection(db, 'users', userId, 'subjects', safeSubj, 'chapters', safeChap, 'topics'),
      where('userId', '==', userId),
      limit(500)
    )
  );
  if (!topicsSnap.empty) {
    await commitRefsBatchDelete(topicsSnap.docs.map((d) => d.ref));
  }
  await deleteDoc(doc(db, 'users', userId, 'subjects', safeSubj, 'chapters', safeChap));
}

async function deleteSubjectNestedFromFirestore(userId: string, subjectId: string): Promise<void> {
  const safeSubj = sanitizeId(subjectId);
  const chaptersSnap = await getDocs(
    query(
      collection(db, 'users', userId, 'subjects', safeSubj, 'chapters'),
      where('userId', '==', userId),
      limit(500)
    )
  );
  for (const chDoc of chaptersSnap.docs) {
    await deleteChapterNestedFromFirestore(userId, safeSubj, chDoc.id);
  }
  await deleteDoc(doc(db, 'users', userId, 'subjects', safeSubj));
}

async function deleteDeckNestedFromFirestore(userId: string, deckId: string): Promise<void> {
  const safeDeck = sanitizeId(deckId);
  const cardsSnap = await getDocs(
    query(
      collection(db, 'users', userId, 'flashcardDecks', safeDeck, 'cards'),
      where('userId', '==', userId),
      limit(1000)
    )
  );
  if (!cardsSnap.empty) {
    await commitRefsBatchDelete(cardsSnap.docs.map((d) => d.ref));
  }
  await deleteDoc(doc(db, 'users', userId, 'flashcardDecks', safeDeck));
}

async function deleteQuizNestedFromFirestore(userId: string, quizId: string): Promise<void> {
  const safeQuiz = sanitizeId(quizId);
  const qSnap = await getDocs(
    query(
      collection(db, 'users', userId, 'quizzes', safeQuiz, 'questions'),
      where('userId', '==', userId),
      limit(500)
    )
  );
  if (!qSnap.empty) {
    await commitRefsBatchDelete(qSnap.docs.map((d) => d.ref));
  }
  await deleteDoc(doc(db, 'users', userId, 'quizzes', safeQuiz));
}

export async function applyActionToFirestore(userId: string, action: SyncQueueItem): Promise<void> {
  const { type, payload } = action;

  switch (type) {
    case 'UPSERT_TASK': {
      const task: Task = payload;
      const safeId = sanitizeId(task.id);
      const path = `users/${userId}/tasks/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'tasks', safeId), buildTaskPayload(userId, task));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_TASK': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/tasks/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'tasks', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_SUBJECT': {
      const subject: SubjectRecord = payload;
      const safeId = sanitizeId(subject.id);
      const path = `users/${userId}/subjects/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'subjects', safeId), buildSubjectPayload(userId, subject));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_SUBJECT': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/subjects/${safeId}`;
      try {
        await deleteSubjectNestedFromFirestore(userId, safeId);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_CHAPTER': {
      const chapter: SyllabusChapter = payload;
      const safeSubj = sanitizeId(chapter.subjectId);
      const safeId = sanitizeId(chapter.id);
      const path = `users/${userId}/subjects/${safeSubj}/chapters/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'subjects', safeSubj, 'chapters', safeId),
          buildChapterPayload(userId, chapter)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_CHAPTER': {
      const safeSubj = sanitizeId(payload.subjectId);
      const safeId = sanitizeId(payload.id);
      const path = `users/${userId}/subjects/${safeSubj}/chapters/${safeId}`;
      try {
        await deleteChapterNestedFromFirestore(userId, safeSubj, safeId);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_TOPIC': {
      const topic: SyllabusTopic = payload;
      const safeSubj = sanitizeId(topic.subjectId);
      const safeChap = sanitizeId(topic.chapterId);
      const safeId = sanitizeId(topic.id);
      const path = `users/${userId}/subjects/${safeSubj}/chapters/${safeChap}/topics/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'subjects', safeSubj, 'chapters', safeChap, 'topics', safeId),
          buildTopicPayload(userId, topic)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_TOPIC': {
      const safeSubj = sanitizeId(payload.subjectId);
      const safeChap = sanitizeId(payload.chapterId);
      const safeId = sanitizeId(payload.id);
      const path = `users/${userId}/subjects/${safeSubj}/chapters/${safeChap}/topics/${safeId}`;
      try {
        await deleteDoc(
          doc(db, 'users', userId, 'subjects', safeSubj, 'chapters', safeChap, 'topics', safeId)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_ASSIGNMENT': {
      const assignment: Assignment = payload;
      const safeId = sanitizeId(assignment.id);
      const path = `users/${userId}/assignments/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'assignments', safeId),
          buildAssignmentPayload(userId, assignment)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_ASSIGNMENT': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/assignments/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'assignments', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_TIMETABLE': {
      const entry: TimetableEntry = payload;
      const safeId = sanitizeId(entry.id);
      const path = `users/${userId}/timetable/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'timetable', safeId),
          buildTimetablePayload(userId, entry)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_TIMETABLE': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/timetable/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'timetable', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_EXAM': {
      const exam: ExamRecord = payload;
      const safeId = sanitizeId(exam.id);
      const path = `users/${userId}/exams/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'exams', safeId), buildExamPayload(userId, exam));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_EXAM': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/exams/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'exams', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_NOTE': {
      const note: NoteRecord = payload;
      const safeId = sanitizeId(note.id);
      const path = `users/${userId}/notes/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'notes', safeId), buildNotePayload(userId, note));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_NOTE': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/notes/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'notes', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_DECK': {
      const deck: FlashcardDeck = payload;
      const safeId = sanitizeId(deck.id);
      const path = `users/${userId}/flashcardDecks/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'flashcardDecks', safeId),
          buildFlashcardDeckPayload(userId, deck)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_DECK': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/flashcardDecks/${safeId}`;
      try {
        await deleteDeckNestedFromFirestore(userId, safeId);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_CARD': {
      const card: Flashcard = payload;
      const safeDeck = sanitizeId(card.deckId);
      const safeId = sanitizeId(card.id);
      const path = `users/${userId}/flashcardDecks/${safeDeck}/cards/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'flashcardDecks', safeDeck, 'cards', safeId),
          buildFlashcardPayload(userId, card)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_CARD': {
      const safeDeck = sanitizeId(payload.deckId);
      const safeId = sanitizeId(payload.id);
      const path = `users/${userId}/flashcardDecks/${safeDeck}/cards/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'flashcardDecks', safeDeck, 'cards', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_REVIEW_EVENT': {
      const ev: ReviewEvent = payload;
      const safeId = sanitizeId(ev.id);
      const path = `users/${userId}/reviewEvents/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'reviewEvents', safeId),
          buildReviewEventPayload(userId, ev)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'UPSERT_QUIZ': {
      const quiz: Quiz = payload;
      const safeId = sanitizeId(quiz.id);
      const path = `users/${userId}/quizzes/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'quizzes', safeId), buildQuizPayload(userId, quiz));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_QUIZ': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/quizzes/${safeId}`;
      try {
        await deleteQuizNestedFromFirestore(userId, safeId);
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_QUIZ_QUESTION': {
      const q: QuizQuestion = payload;
      const safeQuiz = sanitizeId(q.quizId);
      const safeId = sanitizeId(q.id);
      const path = `users/${userId}/quizzes/${safeQuiz}/questions/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'quizzes', safeQuiz, 'questions', safeId),
          buildQuizQuestionPayload(userId, q)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_QUIZ_QUESTION': {
      const safeQuiz = sanitizeId(payload.quizId);
      const safeId = sanitizeId(payload.id);
      const path = `users/${userId}/quizzes/${safeQuiz}/questions/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'quizzes', safeQuiz, 'questions', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_QUIZ_ATTEMPT': {
      const att: QuizAttempt = payload;
      const safeId = sanitizeId(att.id);
      const path = `users/${userId}/quizAttempts/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'quizAttempts', safeId),
          buildQuizAttemptPayload(userId, att)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_QUIZ_ATTEMPT': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/quizAttempts/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'quizAttempts', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_MATERIAL': {
      const mat: StudyMaterial = payload;
      const safeId = sanitizeId(mat.id);
      const path = `users/${userId}/studyMaterials/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'studyMaterials', safeId),
          buildStudyMaterialPayload(userId, mat)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_MATERIAL': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/studyMaterials/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'studyMaterials', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_SESSION': {
      const session: FocusSession = payload;
      const safeId = sanitizeId(session.id);
      const path = `users/${userId}/sessions/${safeId}`;
      try {
        await setDoc(doc(db, 'users', userId, 'sessions', safeId), buildSessionPayload(userId, session));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_SESSION': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/sessions/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'sessions', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPSERT_DAILY_PLAN': {
      const plan: DailyPlan = payload;
      const safeId = sanitizeId(plan.id || plan.date);
      const path = `users/${userId}/dailyPlans/${safeId}`;
      try {
        await setDoc(
          doc(db, 'users', userId, 'dailyPlans', safeId),
          buildDailyPlanPayload(userId, plan)
        );
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }

    case 'DELETE_DAILY_PLAN': {
      const safeId = sanitizeId(typeof payload === 'string' ? payload : payload.id);
      const path = `users/${userId}/dailyPlans/${safeId}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'dailyPlans', safeId));
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      break;
    }

    case 'UPDATE_SETTINGS': {
      const settings: UserSettings = payload;
      const path = `users/${userId}/settings/preferences`;
      try {
        const dataToSave: Record<string, unknown> = {
          userId,
          studentName: clampString(settings.studentName, 60, 'Student') || 'Student',
          dailyGoalMinutes: clampNumber(settings.dailyGoalMinutes, 1, 1440, 120),
          weeklyGoalMinutes: clampNumber(settings.weeklyGoalMinutes || 600, 1, 10080, 600),
          focusDurationMinutes: clampNumber(settings.focusDurationMinutes, 1, 180, 25),
          shortBreakMinutes: clampNumber(settings.shortBreakMinutes, 1, 60, 5),
          longBreakMinutes: clampNumber(settings.longBreakMinutes, 1, 90, 15),
          longBreakInterval: clampNumber(settings.longBreakInterval || 4, 1, 12, 4),
          soundEnabled: Boolean(settings.soundEnabled),
          notificationsEnabled: Boolean(settings.notificationsEnabled),
          autoStartBreak: Boolean(settings.autoStartBreak),
          autoStartFocus: Boolean(settings.autoStartFocus),
          theme: settings.theme === 'dark' ? 'dark' : 'light',
          onboarded: Boolean(settings.onboarded),
          updatedAt: new Date().toISOString().slice(0, 50),
        };
        await setDoc(doc(db, 'users', userId, 'settings', 'preferences'), dataToSave, {
          merge: true,
        });
      } catch (err) {
        if (isNetworkOrOfflineError(err)) throw err;
        handleFirestoreError(err, OperationType.WRITE, path);
      }
      break;
    }
  }
}

export async function flushSyncQueue(
  userId: string,
  onProgress?: (pendingCount: number) => void
): Promise<{ success: boolean; processed: number; failed: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { success: false, processed: 0, failed: getStoredSyncQueue().length };
  }

  const queue = getStoredSyncQueue();
  if (queue.length === 0) {
    onProgress?.(0);
    return { success: true, processed: 0, failed: 0 };
  }

  let processed = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      await applyActionToFirestore(userId, item);
      processed++;
      removeQueueItems([item.id]);
      onProgress?.(queue.length - processed);
    } catch (err) {
      console.warn(`Sync queue item ${item.id} deferral:`, err);
      failed++;
      break;
    }
  }

  return { success: failed === 0, processed, failed };
}

async function dispatchSyncAction(
  userId: string,
  type: SyncActionType,
  payload: unknown
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueSyncAction(type, payload);
    return;
  }
  try {
    await applyActionToFirestore(userId, {
      id: `${type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      type,
      payload,
    });
  } catch (err) {
    if (isNetworkOrOfflineError(err)) {
      enqueueSyncAction(type, payload);
    } else {
      throw err;
    }
  }
}

// Core & Academic Sync Dispatchers
export const syncTaskToFirestore = (userId: string, task: Task) =>
  dispatchSyncAction(userId, 'UPSERT_TASK', task);
export const deleteTaskFromFirestore = (userId: string, taskId: string) =>
  dispatchSyncAction(userId, 'DELETE_TASK', { id: taskId });
export const syncSubjectToFirestore = (userId: string, subject: SubjectRecord) =>
  dispatchSyncAction(userId, 'UPSERT_SUBJECT', subject);
export const deleteSubjectFromFirestore = (userId: string, subjectId: string) =>
  dispatchSyncAction(userId, 'DELETE_SUBJECT', { id: subjectId });
export const syncChapterToFirestore = (userId: string, chapter: SyllabusChapter) =>
  dispatchSyncAction(userId, 'UPSERT_CHAPTER', chapter);
export const deleteChapterFromFirestore = (userId: string, subjectId: string, chapterId: string) =>
  dispatchSyncAction(userId, 'DELETE_CHAPTER', { subjectId, id: chapterId });
export const syncTopicToFirestore = (userId: string, topic: SyllabusTopic) =>
  dispatchSyncAction(userId, 'UPSERT_TOPIC', topic);
export const deleteTopicFromFirestore = (
  userId: string,
  subjectId: string,
  chapterId: string,
  topicId: string
) => dispatchSyncAction(userId, 'DELETE_TOPIC', { subjectId, chapterId, id: topicId });
export const syncAssignmentToFirestore = (userId: string, assignment: Assignment) =>
  dispatchSyncAction(userId, 'UPSERT_ASSIGNMENT', assignment);
export const deleteAssignmentFromFirestore = (userId: string, assignmentId: string) =>
  dispatchSyncAction(userId, 'DELETE_ASSIGNMENT', { id: assignmentId });
export const syncTimetableToFirestore = (userId: string, entry: TimetableEntry) =>
  dispatchSyncAction(userId, 'UPSERT_TIMETABLE', entry);
export const deleteTimetableFromFirestore = (userId: string, classId: string) =>
  dispatchSyncAction(userId, 'DELETE_TIMETABLE', { id: classId });
export const syncExamToFirestore = (userId: string, exam: ExamRecord) =>
  dispatchSyncAction(userId, 'UPSERT_EXAM', exam);
export const deleteExamFromFirestore = (userId: string, examId: string) =>
  dispatchSyncAction(userId, 'DELETE_EXAM', { id: examId });
export const syncSessionToFirestore = (userId: string, session: FocusSession) =>
  dispatchSyncAction(userId, 'UPSERT_SESSION', session);
export const deleteSessionFromFirestore = (userId: string, sessionId: string) =>
  dispatchSyncAction(userId, 'DELETE_SESSION', { id: sessionId });
export const syncDailyPlanToFirestore = (userId: string, plan: DailyPlan) =>
  dispatchSyncAction(userId, 'UPSERT_DAILY_PLAN', plan);
export const syncSettingsToFirestore = (userId: string, settings: UserSettings) =>
  dispatchSyncAction(userId, 'UPDATE_SETTINGS', settings);

// Release 2 Learning Workspace Sync Dispatchers
export const syncNoteToFirestore = (userId: string, note: NoteRecord) =>
  dispatchSyncAction(userId, 'UPSERT_NOTE', note);
export const deleteNoteFromFirestore = (userId: string, noteId: string) =>
  dispatchSyncAction(userId, 'DELETE_NOTE', { id: noteId });
export const syncFlashcardDeckToFirestore = (userId: string, deck: FlashcardDeck) =>
  dispatchSyncAction(userId, 'UPSERT_DECK', deck);
export const deleteFlashcardDeckFromFirestore = (userId: string, deckId: string) =>
  dispatchSyncAction(userId, 'DELETE_DECK', { id: deckId });
export const syncFlashcardToFirestore = (userId: string, card: Flashcard) =>
  dispatchSyncAction(userId, 'UPSERT_CARD', card);
export const deleteFlashcardFromFirestore = (userId: string, deckId: string, cardId: string) =>
  dispatchSyncAction(userId, 'DELETE_CARD', { deckId, id: cardId });
export const syncReviewEventToFirestore = (userId: string, event: ReviewEvent) =>
  dispatchSyncAction(userId, 'UPSERT_REVIEW_EVENT', event);
export const syncQuizToFirestore = (userId: string, quiz: Quiz) =>
  dispatchSyncAction(userId, 'UPSERT_QUIZ', quiz);
export const deleteQuizFromFirestore = (userId: string, quizId: string) =>
  dispatchSyncAction(userId, 'DELETE_QUIZ', { id: quizId });
export const syncQuizQuestionToFirestore = (userId: string, question: QuizQuestion) =>
  dispatchSyncAction(userId, 'UPSERT_QUIZ_QUESTION', question);
export const deleteQuizQuestionFromFirestore = (
  userId: string,
  quizId: string,
  questionId: string
) => dispatchSyncAction(userId, 'DELETE_QUIZ_QUESTION', { quizId, id: questionId });
export const syncQuizAttemptToFirestore = (userId: string, attempt: QuizAttempt) =>
  dispatchSyncAction(userId, 'UPSERT_QUIZ_ATTEMPT', attempt);
export const deleteQuizAttemptFromFirestore = (userId: string, attemptId: string) =>
  dispatchSyncAction(userId, 'DELETE_QUIZ_ATTEMPT', { id: attemptId });
export const syncStudyMaterialToFirestore = (userId: string, material: StudyMaterial) =>
  dispatchSyncAction(userId, 'UPSERT_MATERIAL', material);
export const deleteStudyMaterialFromFirestore = (userId: string, materialId: string) =>
  dispatchSyncAction(userId, 'DELETE_MATERIAL', { id: materialId });

export async function syncDailyStatsSnapshot(
  userId: string,
  date: string,
  focusMinutes: number,
  sessionsCount: number,
  tasksCompleted: number,
  goalMinutes: number
): Promise<void> {
  const safeId = sanitizeId(date);
  const path = `users/${userId}/dailyStats/${safeId}`;
  try {
    await setDoc(
      doc(db, 'users', userId, 'dailyStats', safeId),
      {
        id: safeId,
        userId,
        date: clampString(date, 30) || new Date().toISOString().split('T')[0],
        focusMinutes: clampNumber(focusMinutes, 0, 1440, 0),
        sessionsCount: clampNumber(sessionsCount, 0, 200, 0),
        tasksCompleted: clampNumber(tasksCompleted, 0, 500, 0),
        goalMinutes: clampNumber(goalMinutes, 1, 1440, 120),
        updatedAt: new Date().toISOString().slice(0, 50),
      },
      { merge: true }
    );
  } catch (err) {
    if (isNetworkOrOfflineError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncUserProfileToFirestore(
  userId: string,
  email: string,
  options?: {
    displayName?: string;
    photoURL?: string;
    dailyGoalMinutes?: number;
    weeklyGoalMinutes?: number;
    createdAt?: string;
  }
): Promise<void> {
  const profilePath = `users/${userId}`;
  try {
    const userRef = doc(db, 'users', userId);
    const data: Record<string, unknown> = {
      userId,
      email: clampString(email, 160, 'user@focusforge0.xyz') || 'user@focusforge0.xyz',
      updatedAt: new Date().toISOString().slice(0, 50),
    };
    if (options?.displayName !== undefined) {
      data.displayName = clampString(options.displayName, 60);
    }
    if (options?.photoURL !== undefined) {
      data.photoURL = clampString(options.photoURL, 1024);
    }
    if (options?.dailyGoalMinutes !== undefined) {
      data.dailyGoalMinutes = clampNumber(options.dailyGoalMinutes, 1, 1440, 120);
    }
    if (options?.weeklyGoalMinutes !== undefined) {
      data.weeklyGoalMinutes = clampNumber(options.weeklyGoalMinutes, 1, 10080, 600);
    }
    if (options?.createdAt) {
      data.createdAt = clampString(options.createdAt, 50);
    }

    await setDoc(userRef, data, { merge: true });
  } catch (err) {
    if (isNetworkOrOfflineError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }
}

export async function fetchSyllabusTreeForSubjects(
  userId: string,
  subjectIds: string[]
): Promise<{ chapters: SyllabusChapter[]; topics: SyllabusTopic[] }> {
  const chapters: SyllabusChapter[] = [];
  const topics: SyllabusTopic[] = [];

  await Promise.all(
    subjectIds.map(async (rawSubjectId) => {
      const safeSubj = sanitizeId(rawSubjectId);
      const chapPath = `users/${userId}/subjects/${safeSubj}/chapters`;
      try {
        const chapSnap = await getDocs(
          query(
            collection(db, 'users', userId, 'subjects', safeSubj, 'chapters'),
            where('userId', '==', userId),
            limit(200)
          )
        );

        await Promise.all(
          chapSnap.docs.map(async (chDoc) => {
            const cd = chDoc.data();
            chapters.push({
              id: cd.id || chDoc.id,
              subjectId: cd.subjectId || safeSubj,
              title: cd.title,
              chapterNumber: cd.chapterNumber,
              notes: cd.notes,
              createdAt: cd.createdAt,
              updatedAt: cd.updatedAt,
            });

            const topicPath = `${chapPath}/${chDoc.id}/topics`;
            try {
              const topicSnap = await getDocs(
                query(
                  collection(db, 'users', userId, 'subjects', safeSubj, 'chapters', chDoc.id, 'topics'),
                  where('userId', '==', userId),
                  limit(200)
                )
              );
              topicSnap.docs.forEach((tDoc) => {
                const td = tDoc.data();
                topics.push({
                  id: td.id || tDoc.id,
                  subjectId: td.subjectId || safeSubj,
                  chapterId: td.chapterId || chDoc.id,
                  title: td.title,
                  status: td.status,
                  notes: td.notes,
                  createdAt: td.createdAt,
                  updatedAt: td.updatedAt,
                });
              });
            } catch (tErr) {
              if (!isNetworkOrOfflineError(tErr)) {
                handleFirestoreError(tErr, OperationType.LIST, topicPath);
              }
            }
          })
        );
      } catch (cErr) {
        if (!isNetworkOrOfflineError(cErr)) {
          handleFirestoreError(cErr, OperationType.LIST, chapPath);
        }
      }
    })
  );

  chapters.sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999));
  topics.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  return { chapters, topics };
}

export async function fetchCardsForDecks(
  userId: string,
  deckIds: string[]
): Promise<Flashcard[]> {
  const cards: Flashcard[] = [];
  await Promise.all(
    deckIds.map(async (rawDeckId) => {
      const safeDeck = sanitizeId(rawDeckId);
      const path = `users/${userId}/flashcardDecks/${safeDeck}/cards`;
      try {
        const snap = await getDocs(
          query(
            collection(db, 'users', userId, 'flashcardDecks', safeDeck, 'cards'),
            where('userId', '==', userId),
            limit(500)
          )
        );
        snap.docs.forEach((dSnap) => {
          const d = dSnap.data();
          cards.push({
            id: d.id || dSnap.id,
            deckId: d.deckId || safeDeck,
            subjectId: d.subjectId,
            chapterId: d.chapterId,
            front: d.front,
            back: d.back,
            explanation: d.explanation,
            imageUrl: d.imageUrl,
            imageStoragePath: d.imageStoragePath,
            difficulty: d.difficulty,
            orderIndex: d.orderIndex ?? 0,
            lastReviewedAt: d.lastReviewedAt,
            nextReviewAt: d.nextReviewAt,
            reviewCount: d.reviewCount ?? 0,
            repetitionState: d.repetitionState || 'new',
            intervalDays: d.intervalDays ?? 0,
            easeFactor: d.easeFactor ?? 2.5,
            lastRating: d.lastRating,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          });
        });
      } catch (err) {
        if (!isNetworkOrOfflineError(err)) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      }
    })
  );
  cards.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  return cards;
}

export async function fetchQuestionsForQuizzes(
  userId: string,
  quizIds: string[]
): Promise<QuizQuestion[]> {
  const questions: QuizQuestion[] = [];
  await Promise.all(
    quizIds.map(async (rawQuizId) => {
      const safeQuiz = sanitizeId(rawQuizId);
      const path = `users/${userId}/quizzes/${safeQuiz}/questions`;
      try {
        const snap = await getDocs(
          query(
            collection(db, 'users', userId, 'quizzes', safeQuiz, 'questions'),
            where('userId', '==', userId),
            limit(300)
          )
        );
        snap.docs.forEach((qSnap) => {
          const d = qSnap.data();
          questions.push({
            id: d.id || qSnap.id,
            quizId: d.quizId || safeQuiz,
            type: d.type,
            prompt: d.prompt,
            options: d.options || [],
            correctAnswer: d.correctAnswer,
            explanation: d.explanation,
            marks: d.marks ?? 1,
            difficulty: d.difficulty,
            orderIndex: d.orderIndex ?? 0,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          });
        });
      } catch (err) {
        if (!isNetworkOrOfflineError(err)) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      }
    })
  );
  questions.sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  return questions;
}

export function subscribeToUserTasks(
  userId: string,
  onTasksUpdated: (tasks: Task[]) => void
): () => void {
  const tasksPath = `users/${userId}/tasks`;
  const q = query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const tasks: Task[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        tasks.push({
          id: d.id || docSnap.id,
          title: d.title,
          description: d.description,
          subject: d.subject,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          assignmentId: d.assignmentId,
          examId: d.examId,
          taskType: d.taskType,
          priority: d.priority,
          estimatedDuration: d.estimatedDuration,
          deadline: d.deadline,
          plannedDate: d.plannedDate,
          subtasks: d.subtasks,
          recurrence: d.recurrence,
          completed: d.completed,
          completedAt: d.completedAt,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      tasks.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onTasksUpdated(tasks);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, tasksPath);
    }
  );
}

export function subscribeToUserSubjects(
  userId: string,
  onSubjectsUpdated: (subjects: SubjectRecord[]) => void
): () => void {
  const path = `users/${userId}/subjects`;
  const q = query(collection(db, 'users', userId, 'subjects'), where('userId', '==', userId), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const subjects: SubjectRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        subjects.push({
          id: d.id || docSnap.id,
          name: d.name,
          code: d.code,
          teacherName: d.teacherName,
          description: d.description,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      subjects.sort((a, b) => a.name.localeCompare(b.name));
      onSubjectsUpdated(subjects);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserAssignments(
  userId: string,
  onAssignmentsUpdated: (assignments: Assignment[]) => void
): () => void {
  const path = `users/${userId}/assignments`;
  const q = query(collection(db, 'users', userId, 'assignments'), where('userId', '==', userId), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Assignment[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          title: d.title,
          description: d.description,
          subjectId: d.subjectId,
          subjectName: d.subjectName,
          chapterId: d.chapterId,
          topicId: d.topicId,
          dueDate: d.dueDate,
          priority: d.priority,
          status: d.status,
          estimatedDuration: d.estimatedDuration,
          linkedTaskId: d.linkedTaskId,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      onAssignmentsUpdated(items);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserTimetable(
  userId: string,
  onTimetableUpdated: (entries: TimetableEntry[]) => void
): () => void {
  const path = `users/${userId}/timetable`;
  const q = query(collection(db, 'users', userId, 'timetable'), where('userId', '==', userId), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: TimetableEntry[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          subjectId: d.subjectId,
          subjectName: d.subjectName,
          teacherName: d.teacherName,
          location: d.location,
          dayOfWeek: d.dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          recurring: Boolean(d.recurring),
          specificDate: d.specificDate,
          notes: d.notes,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      onTimetableUpdated(items);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserExams(
  userId: string,
  onExamsUpdated: (exams: ExamRecord[]) => void
): () => void {
  const path = `users/${userId}/exams`;
  const q = query(collection(db, 'users', userId, 'exams'), where('userId', '==', userId), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ExamRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: d.id || docSnap.id,
          title: d.title,
          subjectId: d.subjectId,
          subjectName: d.subjectName,
          examDate: d.examDate,
          startTime: d.startTime,
          maxMarks: d.maxMarks,
          location: d.location,
          chapterIds: d.chapterIds || [],
          notes: d.notes,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      items.sort((a, b) => a.examDate.localeCompare(b.examDate));
      onExamsUpdated(items);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserNotes(
  userId: string,
  onNotesUpdated: (notes: NoteRecord[]) => void
): () => void {
  const path = `users/${userId}/notes`;
  const q = query(collection(db, 'users', userId, 'notes'), where('userId', '==', userId), limit(500));

  return onSnapshot(
    q,
    (snapshot) => {
      const notes: NoteRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        notes.push({
          id: d.id || docSnap.id,
          title: d.title,
          contentHtml: d.contentHtml || '',
          plainText: d.plainText || '',
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          topicId: d.topicId,
          tags: d.tags || [],
          pinned: Boolean(d.pinned),
          favorite: Boolean(d.favorite),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      notes.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onNotesUpdated(notes);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserFlashcardDecks(
  userId: string,
  onDecksUpdated: (decks: FlashcardDeck[]) => void
): () => void {
  const path = `users/${userId}/flashcardDecks`;
  const q = query(
    collection(db, 'users', userId, 'flashcardDecks'),
    where('userId', '==', userId),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const decks: FlashcardDeck[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        decks.push({
          id: d.id || docSnap.id,
          title: d.title,
          description: d.description,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          tags: d.tags || [],
          cardCount: d.cardCount,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      decks.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onDecksUpdated(decks);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserReviewEvents(
  userId: string,
  onEventsUpdated: (events: ReviewEvent[]) => void
): () => void {
  const path = `users/${userId}/reviewEvents`;
  const q = query(
    collection(db, 'users', userId, 'reviewEvents'),
    where('userId', '==', userId),
    limit(1000)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const events: ReviewEvent[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        events.push({
          id: d.id || docSnap.id,
          deckId: d.deckId,
          cardId: d.cardId,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          rating: d.rating,
          reviewedAt: d.reviewedAt,
        });
      });
      events.sort((a, b) => new Date(b.reviewedAt).getTime() - new Date(a.reviewedAt).getTime());
      onEventsUpdated(events);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserQuizzes(
  userId: string,
  onQuizzesUpdated: (quizzes: Quiz[]) => void
): () => void {
  const path = `users/${userId}/quizzes`;
  const q = query(collection(db, 'users', userId, 'quizzes'), where('userId', '==', userId), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const quizzes: Quiz[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        quizzes.push({
          id: d.id || docSnap.id,
          title: d.title,
          description: d.description,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          topicId: d.topicId,
          timeLimitMinutes: d.timeLimitMinutes,
          passingPercentage: d.passingPercentage ?? 60,
          questionCount: d.questionCount,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      quizzes.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      onQuizzesUpdated(quizzes);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserQuizAttempts(
  userId: string,
  onAttemptsUpdated: (attempts: QuizAttempt[]) => void
): () => void {
  const path = `users/${userId}/quizAttempts`;
  const q = query(
    collection(db, 'users', userId, 'quizAttempts'),
    where('userId', '==', userId),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const attempts: QuizAttempt[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        attempts.push({
          id: d.id || docSnap.id,
          quizId: d.quizId,
          quizTitle: d.quizTitle,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          topicId: d.topicId,
          answers: d.answers || [],
          totalMarks: d.totalMarks,
          obtainedMarks: d.obtainedMarks,
          percentage: d.percentage,
          passed: Boolean(d.passed),
          correctCount: d.correctCount,
          incorrectCount: d.incorrectCount,
          unansweredCount: d.unansweredCount,
          timeTakenSeconds: d.timeTakenSeconds,
          startedAt: d.startedAt,
          completedAt: d.completedAt,
        });
      });
      attempts.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
      onAttemptsUpdated(attempts);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserStudyMaterials(
  userId: string,
  onMaterialsUpdated: (materials: StudyMaterial[]) => void
): () => void {
  const path = `users/${userId}/studyMaterials`;
  const q = query(
    collection(db, 'users', userId, 'studyMaterials'),
    where('userId', '==', userId),
    limit(500)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const materials: StudyMaterial[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        materials.push({
          id: d.id || docSnap.id,
          title: d.title,
          description: d.description,
          type: d.type,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          topicId: d.topicId,
          url: d.url,
          storagePath: d.storagePath,
          fileName: d.fileName,
          fileSizeBytes: d.fileSizeBytes,
          mimeType: d.mimeType,
          pinned: Boolean(d.pinned),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      });
      materials.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onMaterialsUpdated(materials);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToUserSessions(
  userId: string,
  onSessionsUpdated: (sessions: FocusSession[]) => void
): () => void {
  const sessionsPath = `users/${userId}/sessions`;
  const q = query(collection(db, 'users', userId, 'sessions'), where('userId', '==', userId), limit(1000));

  return onSnapshot(
    q,
    (snapshot) => {
      const sessions: FocusSession[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        sessions.push({
          id: d.id || docSnap.id,
          startTime: d.startTime,
          endTime: d.endTime,
          durationMinutes: d.durationMinutes,
          subject: d.subject,
          subjectId: d.subjectId,
          chapterId: d.chapterId,
          taskId: d.taskId,
          taskTitle: d.taskTitle,
          learningResourceType: d.learningResourceType,
          learningResourceId: d.learningResourceId,
          learningResourceTitle: d.learningResourceTitle,
          distractions: d.distractions || [],
          notes: d.notes,
          completed: d.completed,
          mode: d.mode,
        });
      });
      sessions.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
      onSessionsUpdated(sessions);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, sessionsPath);
    }
  );
}

export function subscribeToUserDailyPlans(
  userId: string,
  onPlansUpdated: (plans: DailyPlan[]) => void
): () => void {
  const plansPath = `users/${userId}/dailyPlans`;
  const q = query(collection(db, 'users', userId, 'dailyPlans'), where('userId', '==', userId), limit(365));

  return onSnapshot(
    q,
    (snapshot) => {
      const plans: DailyPlan[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        plans.push({
          id: d.id || docSnap.id,
          date: d.date,
          goalMinutes: d.goalMinutes,
          notes: d.notes,
          activities: d.activities || [],
          updatedAt: d.updatedAt,
        });
      });
      onPlansUpdated(plans);
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.LIST, plansPath);
    }
  );
}

export function subscribeToUserSettings(
  userId: string,
  onSettingsUpdated: (settings: Partial<UserSettings>) => void
): () => void {
  const settingsPath = `users/${userId}/settings/preferences`;
  return onSnapshot(
    doc(db, 'users', userId, 'settings', 'preferences'),
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onSettingsUpdated({
          studentName: d.studentName,
          dailyGoalMinutes: d.dailyGoalMinutes,
          weeklyGoalMinutes: d.weeklyGoalMinutes,
          focusDurationMinutes: d.focusDurationMinutes,
          shortBreakMinutes: d.shortBreakMinutes,
          longBreakMinutes: d.longBreakMinutes,
          longBreakInterval: d.longBreakInterval,
          soundEnabled: d.soundEnabled,
          notificationsEnabled: d.notificationsEnabled,
          autoStartBreak: d.autoStartBreak,
          autoStartFocus: d.autoStartFocus,
          theme: d.theme,
          onboarded: d.onboarded,
        });
      }
    },
    (error) => {
      if (isNetworkOrOfflineError(error)) return;
      handleFirestoreError(error, OperationType.GET, settingsPath);
    }
  );
}

/**
 * Safe idempotent migration from local data -> Firestore.
 * Never overwrites existing cloud records; only creates missing IDs.
 */
export async function runOneTimeLocalMigration(
  userId: string,
  localTasks: Task[],
  localSessions: FocusSession[],
  localPlans: DailyPlan[],
  localSettings: UserSettings,
  localAcademic?: {
    subjectRecords: SubjectRecord[];
    chapters: SyllabusChapter[];
    topics: SyllabusTopic[];
    assignments: Assignment[];
    timetable: TimetableEntry[];
    exams: ExamRecord[];
  },
  localLearning?: {
    notes: NoteRecord[];
    flashcardDecks: FlashcardDeck[];
    flashcards: Flashcard[];
    reviewEvents: ReviewEvent[];
    quizzes: Quiz[];
    quizQuestions: QuizQuestion[];
    quizAttempts: QuizAttempt[];
    studyMaterials: StudyMaterial[];
  }
): Promise<{ migrated: boolean; count: number }> {
  if (typeof window === 'undefined') return { migrated: false, count: 0 };
  const flagKey = `${MIGRATION_KEY_PREFIX}${userId}`;
  const academicFlagKey = `${ACADEMIC_MIGRATION_KEY_PREFIX}${userId}`;
  const learningFlagKey = `${LEARNING_MIGRATION_KEY_PREFIX}${userId}`;
  const coreDone = localStorage.getItem(flagKey) === 'true';
  const academicDone = localStorage.getItem(academicFlagKey) === 'true';
  const learningDone = localStorage.getItem(learningFlagKey) === 'true';

  if (coreDone && academicDone && learningDone) {
    return { migrated: false, count: 0 };
  }

  try {
    let count = 0;

    if (!coreDone) {
      const [tasksSnap, sessionsSnap, plansSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', userId, 'tasks'), where('userId', '==', userId), limit(500))),
        getDocs(query(collection(db, 'users', userId, 'sessions'), where('userId', '==', userId), limit(1000))),
        getDocs(query(collection(db, 'users', userId, 'dailyPlans'), where('userId', '==', userId), limit(365))),
      ]);

      const existingTaskIds = new Set(tasksSnap.docs.map((d) => d.id));
      const existingSessionIds = new Set(sessionsSnap.docs.map((d) => d.id));
      const existingPlanIds = new Set(plansSnap.docs.map((d) => d.id));

      for (const t of localTasks) {
        const safeId = sanitizeId(t.id);
        if (!existingTaskIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_task_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_TASK',
            payload: t,
          });
          count++;
        }
      }

      for (const s of localSessions) {
        const safeId = sanitizeId(s.id);
        if (!existingSessionIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_session_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_SESSION',
            payload: s,
          });
          count++;
        }
      }

      for (const p of localPlans) {
        const safeId = sanitizeId(p.id || p.date);
        if (!existingPlanIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_plan_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_DAILY_PLAN',
            payload: p,
          });
          count++;
        }
      }

      if (tasksSnap.empty && sessionsSnap.empty) {
        await applyActionToFirestore(userId, {
          id: 'mig_settings',
          timestamp: Date.now(),
          type: 'UPDATE_SETTINGS',
          payload: localSettings,
        });
      }

      localStorage.setItem(flagKey, 'true');
    }

    if (!academicDone && localAcademic) {
      const [subjSnap, assignSnap, ttSnap, examSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', userId, 'subjects'), where('userId', '==', userId), limit(100))),
        getDocs(query(collection(db, 'users', userId, 'assignments'), where('userId', '==', userId), limit(500))),
        getDocs(query(collection(db, 'users', userId, 'timetable'), where('userId', '==', userId), limit(200))),
        getDocs(query(collection(db, 'users', userId, 'exams'), where('userId', '==', userId), limit(200))),
      ]);

      const existingSubjIds = new Set(subjSnap.docs.map((d) => d.id));
      const existingAssignIds = new Set(assignSnap.docs.map((d) => d.id));
      const existingTtIds = new Set(ttSnap.docs.map((d) => d.id));
      const existingExamIds = new Set(examSnap.docs.map((d) => d.id));

      const remoteTree = await fetchSyllabusTreeForSubjects(userId, Array.from(existingSubjIds));
      const existingChapterIds = new Set(remoteTree.chapters.map((c) => c.id));
      const existingTopicIds = new Set(remoteTree.topics.map((t) => t.id));

      for (const sr of localAcademic.subjectRecords) {
        const safeId = sanitizeId(sr.id);
        if (!existingSubjIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_subj_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_SUBJECT',
            payload: sr,
          });
          existingSubjIds.add(safeId);
          count++;
        }
      }

      for (const ch of localAcademic.chapters) {
        const safeId = sanitizeId(ch.id);
        const safeSubj = sanitizeId(ch.subjectId);
        if (existingSubjIds.has(safeSubj) && !existingChapterIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_chap_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_CHAPTER',
            payload: ch,
          });
          existingChapterIds.add(safeId);
          count++;
        }
      }

      for (const top of localAcademic.topics) {
        const safeId = sanitizeId(top.id);
        const safeChap = sanitizeId(top.chapterId);
        if (existingChapterIds.has(safeChap) && !existingTopicIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_top_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_TOPIC',
            payload: top,
          });
          existingTopicIds.add(safeId);
          count++;
        }
      }

      for (const a of localAcademic.assignments) {
        const safeId = sanitizeId(a.id);
        if (!existingAssignIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_assign_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_ASSIGNMENT',
            payload: a,
          });
          count++;
        }
      }

      for (const tt of localAcademic.timetable) {
        const safeId = sanitizeId(tt.id);
        if (!existingTtIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_tt_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_TIMETABLE',
            payload: tt,
          });
          count++;
        }
      }

      for (const ex of localAcademic.exams) {
        const safeId = sanitizeId(ex.id);
        if (!existingExamIds.has(safeId)) {
          await applyActionToFirestore(userId, {
            id: `mig_exam_${safeId}`,
            timestamp: Date.now(),
            type: 'UPSERT_EXAM',
            payload: ex,
          });
          count++;
        }
      }

      localStorage.setItem(academicFlagKey, 'true');
    }

    if (!learningDone && localLearning) {
      const [notesSnap, decksSnap, quizzesSnap, attemptsSnap, matSnap, revSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', userId, 'notes'), where('userId', '==', userId), limit(500))),
        getDocs(query(collection(db, 'users', userId, 'flashcardDecks'), where('userId', '==', userId), limit(200))),
        getDocs(query(collection(db, 'users', userId, 'quizzes'), where('userId', '==', userId), limit(200))),
        getDocs(query(collection(db, 'users', userId, 'quizAttempts'), where('userId', '==', userId), limit(500))),
        getDocs(query(collection(db, 'users', userId, 'studyMaterials'), where('userId', '==', userId), limit(500))),
        getDocs(query(collection(db, 'users', userId, 'reviewEvents'), where('userId', '==', userId), limit(500))),
      ]);

      const existingNoteIds = new Set(notesSnap.docs.map((d) => d.id));
      const existingDeckIds = new Set(decksSnap.docs.map((d) => d.id));
      const existingQuizIds = new Set(quizzesSnap.docs.map((d) => d.id));
      const existingAttemptIds = new Set(attemptsSnap.docs.map((d) => d.id));
      const existingMaterialIds = new Set(matSnap.docs.map((d) => d.id));
      const existingRevIds = new Set(revSnap.docs.map((d) => d.id));

      const remoteCards = await fetchCardsForDecks(userId, Array.from(existingDeckIds));
      const existingCardIds = new Set(remoteCards.map((c) => c.id));
      const remoteQs = await fetchQuestionsForQuizzes(userId, Array.from(existingQuizIds));
      const existingQIds = new Set(remoteQs.map((q) => q.id));

      for (const n of localLearning.notes) {
        const safeId = sanitizeId(n.id);
        if (!existingNoteIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_note_${safeId}`, timestamp: Date.now(), type: 'UPSERT_NOTE', payload: n });
          count++;
        }
      }
      for (const d of localLearning.flashcardDecks) {
        const safeId = sanitizeId(d.id);
        if (!existingDeckIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_deck_${safeId}`, timestamp: Date.now(), type: 'UPSERT_DECK', payload: d });
          existingDeckIds.add(safeId);
          count++;
        }
      }
      for (const c of localLearning.flashcards) {
        const safeId = sanitizeId(c.id);
        const safeDeck = sanitizeId(c.deckId);
        if (existingDeckIds.has(safeDeck) && !existingCardIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_card_${safeId}`, timestamp: Date.now(), type: 'UPSERT_CARD', payload: c });
          existingCardIds.add(safeId);
          count++;
        }
      }
      for (const rev of localLearning.reviewEvents) {
        const safeId = sanitizeId(rev.id);
        if (!existingRevIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_rev_${safeId}`, timestamp: Date.now(), type: 'UPSERT_REVIEW_EVENT', payload: rev });
          count++;
        }
      }
      for (const q of localLearning.quizzes) {
        const safeId = sanitizeId(q.id);
        if (!existingQuizIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_quiz_${safeId}`, timestamp: Date.now(), type: 'UPSERT_QUIZ', payload: q });
          existingQuizIds.add(safeId);
          count++;
        }
      }
      for (const qq of localLearning.quizQuestions) {
        const safeId = sanitizeId(qq.id);
        const safeQuiz = sanitizeId(qq.quizId);
        if (existingQuizIds.has(safeQuiz) && !existingQIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_qq_${safeId}`, timestamp: Date.now(), type: 'UPSERT_QUIZ_QUESTION', payload: qq });
          existingQIds.add(safeId);
          count++;
        }
      }
      for (const att of localLearning.quizAttempts) {
        const safeId = sanitizeId(att.id);
        if (!existingAttemptIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_att_${safeId}`, timestamp: Date.now(), type: 'UPSERT_QUIZ_ATTEMPT', payload: att });
          count++;
        }
      }
      for (const mat of localLearning.studyMaterials) {
        const safeId = sanitizeId(mat.id);
        if (!existingMaterialIds.has(safeId)) {
          await applyActionToFirestore(userId, { id: `mig_mat_${safeId}`, timestamp: Date.now(), type: 'UPSERT_MATERIAL', payload: mat });
          count++;
        }
      }

      localStorage.setItem(learningFlagKey, 'true');
    }

    return { migrated: true, count };
  } catch (err) {
    console.warn('Local migration deferred:', err);
    return { migrated: false, count: 0 };
  }
}

export async function deleteAllUserCloudData(userId: string): Promise<void> {
  // Delete nested subjects -> chapters -> topics
  try {
    const subjSnap = await getDocs(
      query(collection(db, 'users', userId, 'subjects'), where('userId', '==', userId), limit(100))
    );
    for (const sDoc of subjSnap.docs) {
      await deleteSubjectNestedFromFirestore(userId, sDoc.id);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/subjects`);
  }

  // Delete nested flashcardDecks -> cards
  try {
    const deckSnap = await getDocs(
      query(collection(db, 'users', userId, 'flashcardDecks'), where('userId', '==', userId), limit(200))
    );
    for (const dDoc of deckSnap.docs) {
      await deleteDeckNestedFromFirestore(userId, dDoc.id);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/flashcardDecks`);
  }

  // Delete nested quizzes -> questions
  try {
    const quizSnap = await getDocs(
      query(collection(db, 'users', userId, 'quizzes'), where('userId', '==', userId), limit(200))
    );
    for (const qDoc of quizSnap.docs) {
      await deleteQuizNestedFromFirestore(userId, qDoc.id);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/quizzes`);
  }

  const subcollections = [
    'tasks',
    'assignments',
    'timetable',
    'exams',
    'notes',
    'reviewEvents',
    'quizAttempts',
    'studyMaterials',
    'sessions',
    'dailyPlans',
    'dailyStats',
    'settings',
  ] as const;

  for (const sub of subcollections) {
    const colPath = `users/${userId}/${sub}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', userId, sub), where('userId', '==', userId), limit(1000))
      );
      if (!snap.empty) {
        await commitRefsBatchDelete(snap.docs.map((d) => d.ref));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, colPath);
    }
  }

  try {
    await deleteDoc(doc(db, 'users', userId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}`);
  }
}
