export type Priority = 'low' | 'medium' | 'high';
export type RecurrenceType = 'none' | 'daily' | 'weekdays' | 'weekly';
export type TopicStatus = 'not_started' | 'learning' | 'completed';
export type AssignmentStatus = 'not_started' | 'in_progress' | 'submitted';
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export type LearningResourceType = 'note' | 'deck' | 'quiz' | 'material';
export type FlashcardDifficulty = 'easy' | 'medium' | 'hard';
export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';
export type RepetitionState = 'new' | 'learning' | 'review' | 'mastered';
export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';
export type StudyMaterialType = 'pdf' | 'image' | 'document' | 'youtube' | 'link';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  subject: string;
  subjectId?: string;
  chapterId?: string;
  assignmentId?: string;
  examId?: string;
  taskType?: 'study' | 'assignment' | 'revision';
  priority: Priority;
  estimatedDuration: number; // in minutes
  deadline?: string; // YYYY-MM-DD
  plannedDate?: string; // YYYY-MM-DD
  subtasks?: Subtask[];
  recurrence?: RecurrenceType;
  completed: boolean;
  completedAt?: string; // ISO string
  createdAt: string; // ISO string
  updatedAt?: string; // ISO string
}

export interface SubjectRecord {
  id: string;
  name: string;
  code?: string;
  teacherName?: string;
  description?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface SyllabusChapter {
  id: string;
  subjectId: string;
  title: string;
  chapterNumber?: number;
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface SyllabusTopic {
  id: string;
  subjectId: string;
  chapterId: string;
  title: string;
  status: TopicStatus;
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Assignment {
  id: string;
  title: string;
  description?: string;
  subjectId: string;
  subjectName: string;
  chapterId?: string;
  topicId?: string;
  dueDate: string; // YYYY-MM-DD
  priority: Priority;
  status: AssignmentStatus;
  estimatedDuration: number; // minutes
  linkedTaskId?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface TimetableEntry {
  id: string;
  subjectId: string;
  subjectName: string;
  teacherName?: string;
  location?: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  recurring: boolean;
  specificDate?: string; // YYYY-MM-DD when recurring is false
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface ExamRecord {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  examDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  maxMarks?: number;
  location?: string;
  chapterIds: string[];
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface NoteRecord {
  id: string;
  title: string;
  contentHtml: string;
  plainText: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface FlashcardDeck {
  id: string;
  title: string;
  description?: string;
  subjectId?: string;
  chapterId?: string;
  tags: string[];
  cardCount?: number;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Flashcard {
  id: string;
  deckId: string;
  subjectId?: string;
  chapterId?: string;
  front: string;
  back: string;
  explanation?: string;
  imageUrl?: string;
  imageStoragePath?: string;
  difficulty?: FlashcardDifficulty;
  orderIndex: number;
  lastReviewedAt?: string; // ISO string
  nextReviewAt?: string; // ISO string
  reviewCount: number;
  repetitionState: RepetitionState;
  intervalDays: number;
  easeFactor: number;
  lastRating?: FlashcardRating;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface ReviewEvent {
  id: string;
  deckId: string;
  cardId: string;
  subjectId?: string;
  chapterId?: string;
  rating: FlashcardRating;
  reviewedAt: string; // ISO string
}

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  timeLimitMinutes?: number;
  passingPercentage: number;
  questionCount?: number;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface QuizQuestion {
  id: string;
  quizId: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation?: string;
  marks: number;
  difficulty?: FlashcardDifficulty;
  orderIndex: number;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface QuizQuestionAnswer {
  questionId: string;
  userAnswer: string;
  markedForReview?: boolean;
  isCorrect: boolean;
  marksAwarded: number;
  needsSelfCheck?: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  answers: QuizQuestionAnswer[];
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  timeTakenSeconds: number;
  startedAt: string; // ISO string
  completedAt: string; // ISO string
}

export interface QuizInProgressDraft {
  quizId: string;
  startedAt: string; // ISO string
  currentIndex: number;
  answers: Record<string, string>;
  markedForReview: string[];
  remainingSeconds?: number;
  savedAt: number;
}

export interface StudyMaterial {
  id: string;
  title: string;
  description?: string;
  type: StudyMaterialType;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  url: string;
  storagePath?: string;
  fileName?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  pinned: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface RecentLearningEntry {
  resourceType: LearningResourceType;
  resourceId: string;
  title: string;
  subjectId?: string;
  accessedAt: string; // ISO string
}

export interface Distraction {
  id: string;
  timestamp: string; // ISO string
  note?: string;
}

export type TimerMode = 'focus' | 'short_break' | 'long_break';

export interface FocusSession {
  id: string;
  startTime: string; // ISO string
  endTime: string; // ISO string
  durationMinutes: number;
  subject: string;
  subjectId?: string;
  chapterId?: string;
  taskId?: string;
  taskTitle?: string;
  learningResourceType?: LearningResourceType;
  learningResourceId?: string;
  learningResourceTitle?: string;
  distractions: Distraction[];
  notes?: string;
  completed: boolean;
  mode: TimerMode;
}

export interface PlannedActivity {
  id: string;
  title: string;
  subject: string;
  subjectId?: string;
  startTime: string; // HH:mm
  durationMinutes: number;
  taskId?: string;
  completed: boolean;
}

export interface DailyPlan {
  id: string; // YYYY-MM-DD
  date: string; // YYYY-MM-DD
  goalMinutes: number;
  notes?: string;
  activities: PlannedActivity[];
  updatedAt: string;
}

export interface UserSettings {
  studentName: string;
  dailyGoalMinutes: number;
  weeklyGoalMinutes: number;
  focusDurationMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number; // sessions before long break (default 4)
  soundEnabled: boolean;
  notificationsEnabled: boolean;
  autoStartBreak: boolean;
  autoStartFocus: boolean;
  theme: 'dark' | 'light';
  onboarded: boolean;
}

export interface ActiveTimerSnapshot {
  mode: TimerMode;
  isRunning: boolean;
  isPaused: boolean;
  totalMs: number;
  remainingMs: number;
  targetEndTimeMs: number | null;
  sessionStartTime: string | null;
  selectedSubject: string;
  selectedSubjectId?: string;
  selectedChapterId?: string;
  linkedTaskId: string;
  learningResourceType?: LearningResourceType;
  learningResourceId?: string;
  learningResourceTitle?: string;
  distractions: Distraction[];
  sessionNotes: string;
  pomodoroCycle: number;
  savedAt: number;
}

export type TaskFilter = 'all' | 'today' | 'upcoming' | 'completed' | 'pending' | 'high_priority';
export type TaskSort = 'deadline' | 'priority' | 'duration' | 'created';
export type HistoryFilter = 'all' | 'today' | 'week' | 'month';
export type ActiveTab =
  | 'dashboard'
  | 'tasks'
  | 'planner'
  | 'timer'
  | 'subjects'
  | 'syllabus'
  | 'assignments'
  | 'timetable'
  | 'exams'
  | 'notes'
  | 'flashcards'
  | 'quizzes'
  | 'materials'
  | 'history'
  | 'analytics'
  | 'review'
  | 'settings';

export interface DailyFocusRecord {
  date: string; // YYYY-MM-DD
  dayLabel: string; // "Mon", "Tue", etc.
  minutes: number;
  sessionsCount: number;
  distractionsCount: number;
  goalMet: boolean;
}

export interface SubjectFocusStat {
  subject: string;
  minutes: number;
  sessionsCount: number;
  percentage: number;
  color: string;
}
