import { readFileSync } from 'node:fs';
import {
  calculateChapterProgress,
  calculateExamPreparation,
  calculateOverallSyllabusProgress,
  calculateSubjectProgress,
  detectTimetableOverlaps,
  getCurrentAndNextClass,
} from './src/utils/academic';
import {
  calculateQuizAnalytics,
  extractYouTubeEmbedUrl,
  getDailyRevisionQueue,
  sanitizeExternalUrl,
  sanitizeRichHtml,
  scheduleNextFlashcardReview,
  scoreQuizAnswers,
  stripHtmlToText,
} from './src/utils/learning';
import {
  ExamRecord,
  Flashcard,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  SyllabusChapter,
  SyllabusTopic,
  TimetableEntry,
} from './src/types';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

const rules = readFileSync('./firestore.rules', 'utf8');
const storageRules = readFileSync('./storage.rules', 'utf8');

// 1. Structural Security Rules Checks ("Dirty Dozen" Invariants)
assert(rules.includes('allow read, write: if false;'), 'Global default deny rule missing');
assert(rules.includes('match /subjects/{subjectId}'), 'Subjects rule block missing');
assert(rules.includes('match /chapters/{chapterId}'), 'Chapters rule block missing');
assert(rules.includes('match /topics/{topicId}'), 'Topics rule block missing');
assert(rules.includes('match /assignments/{assignmentId}'), 'Assignments rule block missing');
assert(rules.includes('match /timetable/{classId}'), 'Timetable rule block missing');
assert(rules.includes('match /exams/{examId}'), 'Exams rule block missing');
assert(rules.includes('match /notes/{noteId}'), 'Notes rule block missing');
assert(rules.includes('match /flashcardDecks/{deckId}'), 'Flashcard decks rule block missing');
assert(rules.includes('match /cards/{cardId}'), 'Flashcards subcollection rule block missing');
assert(rules.includes('match /reviewEvents/{reviewId}'), 'ReviewEvents rule block missing');
assert(rules.includes('match /quizzes/{quizId}'), 'Quizzes rule block missing');
assert(rules.includes('match /questions/{questionId}'), 'Quiz questions subcollection rule block missing');
assert(rules.includes('match /quizAttempts/{attemptId}'), 'QuizAttempts rule block missing');
assert(rules.includes('match /studyMaterials/{materialId}'), 'StudyMaterials rule block missing');

assert(
  rules.includes('exists(/databases/$(database)/documents/users/$(userId)/subjects/$(subjectId))'),
  'Master Gate exists() check missing for chapters'
);
assert(
  rules.includes('exists(/databases/$(database)/documents/users/$(userId)/subjects/$(subjectId)/chapters/$(chapterId))'),
  'Master Gate exists() check missing for topics'
);
assert(
  rules.includes('exists(/databases/$(database)/documents/users/$(userId)/flashcardDecks/$(deckId))'),
  'Master Gate exists() check missing for flashcards'
);
assert(
  rules.includes('exists(/databases/$(database)/documents/users/$(userId)/quizzes/$(quizId))'),
  'Master Gate exists() check missing for quiz questions'
);
assert(
  rules.includes("data.status in ['not_started', 'learning', 'completed']"),
  'Syllabus topic status enum guard missing'
);
assert(
  rules.includes("data.type in ['multiple_choice', 'true_false', 'short_answer']"),
  'QuizQuestion type enum guard missing'
);
assert(
  rules.includes("data.type in ['pdf', 'image', 'document', 'youtube', 'link']"),
  'StudyMaterial type enum guard missing'
);
assert(
  storageRules.includes('match /users/{userId}/study-materials/{materialId}/{fileName}'),
  'Storage rule for study-materials missing'
);
assert(
  !storageRules.includes('image/svg+xml'),
  'Storage rule must not allow SVG uploads to prevent stored XSS'
);

// 2. Functional Academic Calculation Tests
const nowIso = '2026-12-11T12:00:00.000Z';
const chapters: SyllabusChapter[] = [
  { id: 'c1', subjectId: 's1', title: 'Algebra', chapterNumber: 1, createdAt: nowIso, updatedAt: nowIso },
  { id: 'c2', subjectId: 's1', title: 'Calculus', chapterNumber: 2, createdAt: nowIso, updatedAt: nowIso },
];
const topics: SyllabusTopic[] = [
  { id: 't1', subjectId: 's1', chapterId: 'c1', title: 'Vectors', status: 'completed', createdAt: nowIso, updatedAt: nowIso },
  { id: 't2', subjectId: 's1', chapterId: 'c1', title: 'Matrices', status: 'completed', createdAt: nowIso, updatedAt: nowIso },
  { id: 't3', subjectId: 's1', chapterId: 'c2', title: 'Limits', status: 'learning', createdAt: nowIso, updatedAt: nowIso },
  { id: 't4', subjectId: 's1', chapterId: 'c2', title: 'Derivatives', status: 'not_started', createdAt: nowIso, updatedAt: nowIso },
];

const c1Prog = calculateChapterProgress('c1', topics);
assert(c1Prog.percentage === 100 && c1Prog.isCompleted === true, 'Chapter 1 should be 100% completed');
const c2Prog = calculateChapterProgress('c2', topics);
assert(c2Prog.percentage === 0 && c2Prog.isCompleted === false, 'Chapter 2 should be 0% completed');

const subjProg = calculateSubjectProgress('s1', chapters, topics);
assert(subjProg.completedChapters === 1 && subjProg.totalChapters === 2, 'Subject completedChapters mismatch');
assert(subjProg.percentage === 50, `Expected 50% subject completion, got ${subjProg.percentage}`);

const overall = calculateOverallSyllabusProgress(chapters, topics);
assert(overall.percentage === 50, 'Overall syllabus percentage mismatch');

const tomorrowExam: ExamRecord = {
  id: 'e1',
  title: 'Math Midterm',
  subjectId: 's1',
  subjectName: 'Math',
  examDate: '2026-12-12',
  chapterIds: ['c1', 'c2'],
  createdAt: nowIso,
  updatedAt: nowIso,
};
const examPrep = calculateExamPreparation(tomorrowExam, chapters, topics, new Date('2026-12-11T10:00:00'));
assert(examPrep.daysRemaining === 1 && examPrep.countdownLabel === 'Tomorrow', 'Exam countdown mismatch');
assert(examPrep.readinessPercentage === 50, 'Exam readiness must reflect real 50% topic completion');

const timetable: TimetableEntry[] = [
  {
    id: 'tt1',
    subjectId: 's1',
    subjectName: 'Math',
    dayOfWeek: 'friday',
    startTime: '09:00',
    endTime: '10:30',
    recurring: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'tt2',
    subjectId: 's1',
    subjectName: 'Math Lab',
    dayOfWeek: 'friday',
    startTime: '11:00',
    endTime: '12:00',
    recurring: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

assert(
  detectTimetableOverlaps({ dayOfWeek: 'friday', startTime: '10:00', endTime: '11:15', recurring: true }, timetable)
    .length === 2,
  'Timetable overlap mismatch'
);
assert(
  detectTimetableOverlaps({ dayOfWeek: 'friday', startTime: '10:30', endTime: '11:00', recurring: true }, timetable)
    .length === 0,
  'Adjacent slot should not overlap'
);

const fridayMorning = new Date('2026-12-11T09:30:00');
const liveStatus = getCurrentAndNextClass(timetable, fridayMorning);
assert(liveStatus.currentClass?.id === 'tt1' && liveStatus.nextClass?.id === 'tt2', 'Current/Next class mismatch');

// 3. Release 2 Learning Security & Logic Tests
const dirtyHtml =
  '<h1>Lecture Notes</h1><script>alert(1)</script><p onclick="evil()">Keep <strong>bold</strong></p><a href="javascript:alert(2)">Bad Link</a><a href="https://focusforge0.xyz">Good Link</a>';
const cleanHtml = sanitizeRichHtml(dirtyHtml);
assert(!cleanHtml.includes('<script>'), 'XSS script tag must be stripped');
assert(!cleanHtml.includes('onclick'), 'Inline event handler must be stripped');
assert(!cleanHtml.includes('javascript:'), 'javascript: URL must be neutralized');
assert(cleanHtml.includes('href="https://focusforge0.xyz/"'), 'Valid https link should remain');
assert(stripHtmlToText(cleanHtml).includes('Lecture Notes'), 'Plain text extraction failed');

assert(sanitizeExternalUrl('javascript:alert(1)') === null, 'Unsafe javascript: URL must be rejected');
assert(sanitizeExternalUrl('https://focusforge0.xyz/docs') !== null, 'Safe HTTPS URL should be accepted');
assert(
  extractYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ')?.videoId === 'dQw4w9WgXcQ',
  'YouTube short link extraction failed'
);

// Spaced repetition scheduling checks
const baseCard: Flashcard = {
  id: 'fc1',
  deckId: 'd1',
  front: 'Q',
  back: 'A',
  orderIndex: 0,
  reviewCount: 0,
  repetitionState: 'new',
  intervalDays: 0,
  easeFactor: 2.5,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};
const refNow = new Date('2026-12-11T10:00:00');
const afterGood = scheduleNextFlashcardReview(baseCard, 'good', refNow);
assert(afterGood.reviewCount === 1 && afterGood.intervalDays === 1 && afterGood.repetitionState === 'learning', 'First good review should set 1d interval');
const afterAgain = scheduleNextFlashcardReview({ ...baseCard, ...afterGood }, 'again', refNow);
assert(afterAgain.intervalDays === 0 && afterAgain.repetitionState === 'learning', 'Again rating must reset interval to 0');

const overdueCard: Flashcard = {
  ...baseCard,
  id: 'fc2',
  reviewCount: 2,
  repetitionState: 'review',
  intervalDays: 3,
  nextReviewAt: '2026-12-09T00:00:00.000Z',
};
const futureCard: Flashcard = {
  ...baseCard,
  id: 'fc3',
  reviewCount: 3,
  repetitionState: 'mastered',
  intervalDays: 25,
  nextReviewAt: '2027-01-05T00:00:00.000Z',
};
const revQueue = getDailyRevisionQueue([baseCard, overdueCard, futureCard], [], refNow);
assert(revQueue.overdue.length === 1 && revQueue.overdue[0].id === 'fc2', 'Overdue card detection failed');
assert(revQueue.newCards.length === 1 && revQueue.newCards[0].id === 'fc1', 'New card detection failed');
assert(revQueue.masteredCards.length === 1 && revQueue.masteredCards[0].id === 'fc3', 'Mastered card detection failed');

// Quiz scoring & analytics tests
const sampleQuiz: Quiz = {
  id: 'q1',
  title: 'Check',
  subjectId: 's1',
  chapterId: 'c2',
  passingPercentage: 60,
  createdAt: nowIso,
  updatedAt: nowIso,
};
const sampleQs: QuizQuestion[] = [
  {
    id: 'qq1',
    quizId: 'q1',
    type: 'multiple_choice',
    prompt: '1+1?',
    options: ['1', '2'],
    correctAnswer: '2',
    marks: 2,
    orderIndex: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'qq2',
    quizId: 'q1',
    type: 'true_false',
    prompt: 'Sky is blue?',
    options: ['True', 'False'],
    correctAnswer: 'True',
    marks: 2,
    orderIndex: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];
const scored = scoreQuizAnswers(sampleQs, { qq1: '2', qq2: 'False' });
assert(scored.obtainedMarks === 2 && scored.totalMarks === 4 && scored.percentage === 50, 'Quiz scoring mismatch');
assert(scored.correctCount === 1 && scored.incorrectCount === 1 && scored.unansweredCount === 0, 'Quiz counts mismatch');

const attempts: QuizAttempt[] = [
  {
    id: 'a1',
    quizId: 'q1',
    quizTitle: 'Check',
    subjectId: 's1',
    chapterId: 'c2',
    answers: scored.answers,
    totalMarks: 4,
    obtainedMarks: 2,
    percentage: 50,
    passed: false,
    correctCount: 1,
    incorrectCount: 1,
    unansweredCount: 0,
    timeTakenSeconds: 45,
    startedAt: nowIso,
    completedAt: nowIso,
  },
];
const qAnalytics = calculateQuizAnalytics(attempts, [sampleQuiz], chapters);
assert(qAnalytics.averagePercentage === 50 && qAnalytics.weakChapters.length === 1, 'Quiz weak chapter analytics mismatch');

console.log('All security rules, academic calculations, and Release 2 learning unit assertions passed.');
