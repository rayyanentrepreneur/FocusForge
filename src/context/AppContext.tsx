import React, { createContext, useContext, useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { auth, googleProvider, validateFirestoreConnection } from '../lib/firebase';
import {
  syncTaskToFirestore,
  deleteTaskFromFirestore,
  syncSessionToFirestore,
  deleteSessionFromFirestore,
  syncDailyPlanToFirestore,
  syncDailyStatsSnapshot,
  syncUserProfileToFirestore,
  syncSettingsToFirestore,
  syncSubjectToFirestore,
  deleteSubjectFromFirestore,
  syncChapterToFirestore,
  deleteChapterFromFirestore,
  syncTopicToFirestore,
  deleteTopicFromFirestore,
  syncAssignmentToFirestore,
  deleteAssignmentFromFirestore,
  syncTimetableToFirestore,
  deleteTimetableFromFirestore,
  syncExamToFirestore,
  deleteExamFromFirestore,
  syncNoteToFirestore,
  deleteNoteFromFirestore,
  syncFlashcardDeckToFirestore,
  deleteFlashcardDeckFromFirestore,
  syncFlashcardToFirestore,
  deleteFlashcardFromFirestore,
  syncReviewEventToFirestore,
  syncQuizToFirestore,
  deleteQuizFromFirestore,
  syncQuizQuestionToFirestore,
  deleteQuizQuestionFromFirestore,
  syncQuizAttemptToFirestore,
  deleteQuizAttemptFromFirestore,
  syncStudyMaterialToFirestore,
  deleteStudyMaterialFromFirestore,
  fetchSyllabusTreeForSubjects,
  fetchCardsForDecks,
  fetchQuestionsForQuizzes,
  subscribeToUserTasks,
  subscribeToUserSessions,
  subscribeToUserDailyPlans,
  subscribeToUserSettings,
  subscribeToUserSubjects,
  subscribeToUserAssignments,
  subscribeToUserTimetable,
  subscribeToUserExams,
  subscribeToUserNotes,
  subscribeToUserFlashcardDecks,
  subscribeToUserReviewEvents,
  subscribeToUserQuizzes,
  subscribeToUserQuizAttempts,
  subscribeToUserStudyMaterials,
  runOneTimeLocalMigration,
  deleteAllUserCloudData,
  flushSyncQueue,
  getStoredSyncQueue,
  clearSyncQueue,
  SyncStatus,
} from '../services/firestoreSync';
import {
  deleteProfileAvatar,
  deleteStorageObjectByPath,
  uploadProfileAvatar,
} from '../services/storageService';
import {
  ActiveTab,
  ActiveTimerSnapshot,
  Assignment,
  AssignmentStatus,
  DailyPlan,
  DayOfWeek,
  Distraction,
  ExamRecord,
  Flashcard,
  FlashcardDeck,
  FlashcardDifficulty,
  FlashcardRating,
  FocusSession,
  LearningResourceType,
  NoteRecord,
  PlannedActivity,
  Priority,
  QuestionType,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  RecentLearningEntry,
  RecurrenceType,
  ReviewEvent,
  StudyMaterial,
  StudyMaterialType,
  SubjectRecord,
  Subtask,
  SyllabusChapter,
  SyllabusTopic,
  Task,
  TimerMode,
  TimetableEntry,
  TopicStatus,
  UserSettings,
} from '../types';
import {
  clearActiveTimerStorage,
  exportBackupData,
  exportSessionsCSV,
  generateDemoData,
  loadActiveTimerFromStorage,
  loadAssignmentsFromStorage,
  loadChaptersFromStorage,
  loadExamsFromStorage,
  loadFlashcardDecksFromStorage,
  loadFlashcardsFromStorage,
  loadNotesFromStorage,
  loadPlansFromStorage,
  loadQuizAttemptsFromStorage,
  loadQuizQuestionsFromStorage,
  loadQuizzesFromStorage,
  loadRecentLearningFromStorage,
  loadReviewEventsFromStorage,
  loadSessionsFromStorage,
  loadSettingsFromStorage,
  loadStudyMaterialsFromStorage,
  loadSubjectRecordsFromStorage,
  loadSubjectsFromStorage,
  loadTasksFromStorage,
  loadTimetableFromStorage,
  loadTopicsFromStorage,
  resetAllStorageData,
  saveActiveTimerToStorage,
  saveAssignmentsToStorage,
  saveChaptersToStorage,
  saveExamsToStorage,
  saveFlashcardDecksToStorage,
  saveFlashcardsToStorage,
  saveNotesToStorage,
  savePlansToStorage,
  saveQuizAttemptsToStorage,
  saveQuizQuestionsToStorage,
  saveQuizzesToStorage,
  saveRecentLearningToStorage,
  saveReviewEventsToStorage,
  saveSessionsToStorage,
  saveSettingsToStorage,
  saveStudyMaterialsToStorage,
  saveSubjectRecordsToStorage,
  saveSubjectsToStorage,
  saveTasksToStorage,
  saveTimetableToStorage,
  saveTopicsToStorage,
  validateAndImportBackup,
} from '../utils/storage';
import {
  formatDateKey,
  getNextRecurringDate,
  getTodayCompletedSessionCount,
  getTodayFocusMinutes,
} from '../utils/analytics';
import {
  sanitizeExternalUrl,
  sanitizeRichHtml,
  scheduleNextFlashcardReview,
  stripHtmlToText,
} from '../utils/learning';
import { playCompletionChime, playDistractionTone, playPauseTone, playStartTone } from '../utils/sound';
import { sendBrowserNotification } from '../utils/notifications';

export interface AddTaskInput {
  title: string;
  description?: string;
  subject: string;
  subjectId?: string;
  chapterId?: string;
  assignmentId?: string;
  examId?: string;
  taskType?: 'study' | 'assignment' | 'revision';
  priority: Priority;
  estimatedDuration: number;
  deadline?: string;
  plannedDate?: string;
  subtasks?: Subtask[];
  recurrence?: RecurrenceType;
}

export interface AddSubjectInput {
  name: string;
  code?: string;
  teacherName?: string;
  description?: string;
}

export interface AddChapterInput {
  subjectId: string;
  title: string;
  chapterNumber?: number;
  notes?: string;
}

export interface AddTopicInput {
  subjectId: string;
  chapterId: string;
  title: string;
  status?: TopicStatus;
  notes?: string;
}

export interface AddAssignmentInput {
  title: string;
  description?: string;
  subjectId: string;
  chapterId?: string;
  topicId?: string;
  dueDate: string;
  priority: Priority;
  status: AssignmentStatus;
  estimatedDuration: number;
}

export interface AddTimetableInput {
  subjectId: string;
  teacherName?: string;
  location?: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  recurring: boolean;
  specificDate?: string;
  notes?: string;
}

export interface AddExamInput {
  title: string;
  subjectId: string;
  examDate: string;
  startTime?: string;
  maxMarks?: number;
  location?: string;
  chapterIds: string[];
  notes?: string;
}

export interface AddNoteInput {
  title?: string;
  contentHtml?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  tags?: string[];
  pinned?: boolean;
  favorite?: boolean;
}

export interface AddFlashcardDeckInput {
  title: string;
  description?: string;
  subjectId?: string;
  chapterId?: string;
  tags?: string[];
}

export interface AddFlashcardInput {
  deckId: string;
  front: string;
  back: string;
  explanation?: string;
  imageUrl?: string;
  imageStoragePath?: string;
  difficulty?: FlashcardDifficulty;
}

export interface AddQuizInput {
  title: string;
  description?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  timeLimitMinutes?: number;
  passingPercentage?: number;
}

export interface AddQuizQuestionInput {
  quizId: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation?: string;
  marks?: number;
  difficulty?: FlashcardDifficulty;
}

export interface AddStudyMaterialInput {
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
  pinned?: boolean;
}

export interface LearningFocusTarget {
  type: LearningResourceType;
  id: string;
  title: string;
  subjectId?: string;
  chapterId?: string;
}

interface TimerCelebration {
  show: boolean;
  duration: number;
  mode: TimerMode;
}

interface AppContextType {
  currentUser: User | null;
  authLoading: boolean;
  guestMode: boolean;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  signInWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ success: boolean; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  updateUserProfileInfo: (
    displayName: string,
    avatarFile?: File,
    onProgress?: (percent: number) => void
  ) => Promise<{ success: boolean; error?: string }>;
  removeUserAvatar: () => Promise<{ success: boolean; error?: string }>;
  deleteUserAccount: (
    currentPassword?: string
  ) => Promise<{ success: boolean; requiresReauth?: boolean; error?: string }>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authModalTab: 'login' | 'signup';
  setAuthModalTab: (tab: 'login' | 'signup') => void;
  // Sync state
  isOnline: boolean;
  syncStatus: SyncStatus;
  pendingSyncCount: number;
  lastSyncedAt: Date | null;
  syncNow: () => Promise<void>;
  // Productivity Data
  tasks: Task[];
  sessions: FocusSession[];
  dailyPlans: DailyPlan[];
  settings: UserSettings;
  subjects: string[];
  // Academic Data
  subjectRecords: SubjectRecord[];
  chapters: SyllabusChapter[];
  topics: SyllabusTopic[];
  assignments: Assignment[];
  timetable: TimetableEntry[];
  exams: ExamRecord[];
  // Learning Workspace Data
  notes: NoteRecord[];
  flashcardDecks: FlashcardDeck[];
  flashcards: Flashcard[];
  reviewEvents: ReviewEvent[];
  quizzes: Quiz[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttempt[];
  studyMaterials: StudyMaterial[];
  recentLearning: RecentLearningEntry[];
  // Navigation & Deep-links
  activeTab: ActiveTab;
  selectedSubjectId: string | null;
  setSelectedSubjectId: (id: string | null) => void;
  selectedChapterId: string | null;
  setSelectedChapterId: (id: string | null) => void;
  selectedExamId: string | null;
  setSelectedExamId: (id: string | null) => void;
  selectedNoteId: string | null;
  setSelectedNoteId: (id: string | null) => void;
  selectedDeckId: string | null;
  setSelectedDeckId: (id: string | null) => void;
  flashcardsInitialView: 'decks' | 'revision';
  setFlashcardsInitialView: (mode: 'decks' | 'revision') => void;
  selectedQuizId: string | null;
  setSelectedQuizId: (id: string | null) => void;
  selectedMaterialId: string | null;
  setSelectedMaterialId: (id: string | null) => void;
  openSubjectDetail: (subjectId: string) => void;
  openChapterDetail: (subjectId: string, chapterId: string) => void;
  openExamDetail: (examId: string) => void;
  openNoteDetail: (noteId: string) => void;
  openDeckDetail: (deckId: string) => void;
  openDailyRevision: () => void;
  openQuizDetail: (quizId: string) => void;
  openMaterialDetail: (materialId: string) => void;
  selectedTaskForTimer: Task | null;
  onboardingModalOpen: boolean;
  quickNewTaskModalOpen: boolean;
  quickNewSubjectModalOpen: boolean;
  quickNewAssignmentModalOpen: boolean;
  quickNewExamModalOpen: boolean;
  quickNewDeckModalOpen: boolean;
  quickNewQuizModalOpen: boolean;
  shortcutsModalOpen: boolean;
  globalSearchOpen: boolean;
  setQuickNewSubjectModalOpen: (open: boolean) => void;
  setQuickNewAssignmentModalOpen: (open: boolean) => void;
  setQuickNewExamModalOpen: (open: boolean) => void;
  setQuickNewDeckModalOpen: (open: boolean) => void;
  setQuickNewQuizModalOpen: (open: boolean) => void;
  // Persistent Timer State & Controls
  timerMode: TimerMode;
  timerIsRunning: boolean;
  timerIsPaused: boolean;
  timerRemainingMs: number;
  timerTotalMs: number;
  timerSubject: string;
  timerSubjectId: string;
  timerChapterId: string;
  timerLinkedTaskId: string;
  timerLearningResource: LearningFocusTarget | null;
  timerDistractions: Distraction[];
  timerSessionNotes: string;
  pomodoroCycle: number;
  focusModeOpen: boolean;
  timerCelebration: TimerCelebration;
  setTimerSubject: (subject: string) => void;
  setTimerLinkedTaskId: (taskId: string) => void;
  clearTimerLearningResource: () => void;
  setTimerSessionNotes: (notes: string) => void;
  setFocusModeOpen: (open: boolean) => void;
  dismissTimerCelebration: () => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  skipTimerPhase: () => void;
  switchTimerMode: (mode: TimerMode) => void;
  finishEarlyAndLog: () => { logged: boolean; reason?: string; minutes?: number };
  recordDistraction: (note?: string) => void;
  // Task & Plan Actions
  addTask: (data: AddTaskInput) => Task;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  assignTaskToDate: (taskId: string, dateKey: string | undefined) => void;
  saveSession: (session: Omit<FocusSession, 'id'>) => FocusSession;
  deleteSession: (id: string) => void;
  getPlanForDate: (dateKey: string) => DailyPlan;
  upsertDailyPlan: (plan: DailyPlan) => void;
  addPlannedActivity: (dateKey: string, activity: Omit<PlannedActivity, 'id'>) => void;
  updatePlannedActivity: (dateKey: string, activity: PlannedActivity) => void;
  togglePlannedActivity: (dateKey: string, activityId: string) => void;
  deletePlannedActivity: (dateKey: string, activityId: string) => void;
  updateDailyPlanMeta: (dateKey: string, goalMinutes: number, notes?: string) => void;
  updateSettings: (newSettings: Partial<UserSettings>) => void;
  addSubject: (name: string) => void;
  // Academic Actions
  addSubjectRecord: (data: AddSubjectInput) => SubjectRecord;
  updateSubjectRecord: (subject: SubjectRecord) => void;
  deleteSubjectRecord: (subjectId: string) => void;
  addChapter: (data: AddChapterInput) => SyllabusChapter;
  updateChapter: (chapter: SyllabusChapter) => void;
  deleteChapter: (subjectId: string, chapterId: string) => void;
  markChapterCompleted: (subjectId: string, chapterId: string, completed?: boolean) => void;
  addTopic: (data: AddTopicInput) => SyllabusTopic;
  updateTopic: (topic: SyllabusTopic) => void;
  setTopicStatus: (topicId: string, status: TopicStatus) => void;
  deleteTopic: (topicId: string) => void;
  addAssignment: (data: AddAssignmentInput) => Assignment;
  updateAssignment: (assignment: Assignment) => void;
  setAssignmentStatus: (assignmentId: string, status: AssignmentStatus) => void;
  deleteAssignment: (assignmentId: string) => void;
  addTimetableEntry: (data: AddTimetableInput) => TimetableEntry;
  updateTimetableEntry: (entry: TimetableEntry) => void;
  deleteTimetableEntry: (id: string) => void;
  addExam: (data: AddExamInput) => ExamRecord;
  updateExam: (exam: ExamRecord) => void;
  deleteExam: (id: string) => void;
  createRevisionTaskForChapter: (subjectId: string, chapterId: string, examId?: string) => Task | null;
  // Learning Workspace Actions
  addNote: (data?: AddNoteInput) => NoteRecord;
  updateNote: (note: NoteRecord) => void;
  duplicateNote: (noteId: string) => NoteRecord | null;
  deleteNote: (noteId: string) => void;
  addFlashcardDeck: (data: AddFlashcardDeckInput) => FlashcardDeck;
  updateFlashcardDeck: (deck: FlashcardDeck) => void;
  duplicateFlashcardDeck: (deckId: string) => FlashcardDeck | null;
  deleteFlashcardDeck: (deckId: string) => void;
  addFlashcard: (data: AddFlashcardInput) => Flashcard;
  updateFlashcard: (card: Flashcard) => void;
  duplicateFlashcard: (cardId: string) => Flashcard | null;
  deleteFlashcard: (deckId: string, cardId: string) => void;
  reorderFlashcards: (deckId: string, orderedCardIds: string[]) => void;
  rateFlashcard: (cardId: string, rating: FlashcardRating) => Flashcard | null;
  addQuiz: (data: AddQuizInput) => Quiz;
  updateQuiz: (quiz: Quiz) => void;
  deleteQuiz: (quizId: string) => void;
  addQuizQuestion: (data: AddQuizQuestionInput) => QuizQuestion;
  updateQuizQuestion: (question: QuizQuestion) => void;
  deleteQuizQuestion: (quizId: string, questionId: string) => void;
  submitQuizAttempt: (attempt: Omit<QuizAttempt, 'id'>) => QuizAttempt;
  deleteQuizAttempt: (attemptId: string) => void;
  addStudyMaterial: (data: AddStudyMaterialInput) => StudyMaterial | null;
  updateStudyMaterial: (material: StudyMaterial) => void;
  deleteStudyMaterial: (materialId: string) => void;
  recordRecentLearningAccess: (entry: Omit<RecentLearningEntry, 'accessedAt'>) => void;
  setActiveTab: (tab: ActiveTab) => void;
  startTimerForTask: (task: Task, enterFocusMode?: boolean) => void;
  startTimerForSubject: (subjectName: string, subjectId?: string, chapterId?: string) => void;
  startTimerForLearningItem: (target: LearningFocusTarget, enterFocusMode?: boolean) => void;
  setSelectedTaskForTimer: (task: Task | null) => void;
  toggleTheme: () => void;
  resetAllData: () => void;
  importBackup: (json: string) => { success: boolean; error?: string };
  exportBackup: () => string;
  exportCSV: () => string;
  loadSampleData: () => void;
  setOnboardingModalOpen: (open: boolean) => void;
  setQuickNewTaskModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setGlobalSearchOpen: (open: boolean) => void;
}

const GUEST_SESSION_KEY = 'focusforge_guest_mode_v1';
const LEGACY_SUBJ_BACKFILL_KEY = 'focusforge_legacy_subj_backfill_v1';

const slugifySubject = (name: string): string => {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'general';
};

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(GUEST_SESSION_KEY) === 'true';
  });

  // Network & Sync status
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => getStoredSyncQueue().length);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(new Date());

  // Core Productivity State
  const [tasks, setTasks] = useState<Task[]>(() => loadTasksFromStorage());
  const [sessions, setSessions] = useState<FocusSession[]>(() => loadSessionsFromStorage());
  const [dailyPlans, setDailyPlans] = useState<DailyPlan[]>(() => loadPlansFromStorage());
  const [settings, setSettings] = useState<UserSettings>(() => loadSettingsFromStorage());
  const [legacySubjectNames, setLegacySubjectNames] = useState<string[]>(() => loadSubjectsFromStorage());

  // Academic State
  const [subjectRecords, setSubjectRecords] = useState<SubjectRecord[]>(() =>
    loadSubjectRecordsFromStorage()
  );
  const [chapters, setChapters] = useState<SyllabusChapter[]>(() => loadChaptersFromStorage());
  const [topics, setTopics] = useState<SyllabusTopic[]>(() => loadTopicsFromStorage());
  const [assignments, setAssignments] = useState<Assignment[]>(() => loadAssignmentsFromStorage());
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() => loadTimetableFromStorage());
  const [exams, setExams] = useState<ExamRecord[]>(() => loadExamsFromStorage());

  // Learning Workspace State
  const [notes, setNotes] = useState<NoteRecord[]>(() => loadNotesFromStorage());
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>(() =>
    loadFlashcardDecksFromStorage()
  );
  const [flashcards, setFlashcards] = useState<Flashcard[]>(() => loadFlashcardsFromStorage());
  const [reviewEvents, setReviewEvents] = useState<ReviewEvent[]>(() =>
    loadReviewEventsFromStorage()
  );
  const [quizzes, setQuizzes] = useState<Quiz[]>(() => loadQuizzesFromStorage());
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() =>
    loadQuizQuestionsFromStorage()
  );
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>(() =>
    loadQuizAttemptsFromStorage()
  );
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() =>
    loadStudyMaterialsFromStorage()
  );
  const [recentLearning, setRecentLearning] = useState<RecentLearningEntry[]>(() =>
    loadRecentLearningFromStorage()
  );

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [flashcardsInitialView, setFlashcardsInitialView] = useState<'decks' | 'revision'>('decks');
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);
  const [selectedTaskForTimer, setSelectedTaskForTimer] = useState<Task | null>(null);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState<boolean>(false);
  const [quickNewTaskModalOpen, setQuickNewTaskModalOpen] = useState<boolean>(false);
  const [quickNewSubjectModalOpen, setQuickNewSubjectModalOpen] = useState<boolean>(false);
  const [quickNewAssignmentModalOpen, setQuickNewAssignmentModalOpen] = useState<boolean>(false);
  const [quickNewExamModalOpen, setQuickNewExamModalOpen] = useState<boolean>(false);
  const [quickNewDeckModalOpen, setQuickNewDeckModalOpen] = useState<boolean>(false);
  const [quickNewQuizModalOpen, setQuickNewQuizModalOpen] = useState<boolean>(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState<boolean>(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'signup'>('login');

  const migrationReadyUidRef = useRef<string | null>(null);
  const localBackfillDoneRef = useRef<boolean>(false);

  // Validate Firestore connection on boot
  useEffect(() => {
    validateFirestoreConnection();
  }, []);

  // Combined subject names list (prioritize structured SubjectRecords + preserved legacy strings)
  const subjects = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const sr of subjectRecords) {
      if (sr.name && !seen.has(sr.name)) {
        seen.add(sr.name);
        list.push(sr.name);
      }
    }
    for (const name of legacySubjectNames) {
      if (name && !seen.has(name)) {
        seen.add(name);
        list.push(name);
      }
    }
    return list.length > 0 ? list : ['General Study'];
  }, [subjectRecords, legacySubjectNames]);

  const enterGuestMode = () => {
    setGuestMode(true);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(GUEST_SESSION_KEY, 'true');
    }
  };

  const exitGuestMode = () => {
    setGuestMode(false);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(GUEST_SESSION_KEY);
    }
  };

  const refreshQueueCount = useCallback(() => {
    const count = getStoredSyncQueue().length;
    setPendingSyncCount(count);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
    } else if (count === 0) {
      setSyncStatus('synced');
    }
  }, []);

  // State setters with storage persistence
  const handleSetTasks = useCallback((newTasks: Task[] | ((prev: Task[]) => Task[])) => {
    setTasks((prev) => {
      const resolved = typeof newTasks === 'function' ? newTasks(prev) : newTasks;
      saveTasksToStorage(resolved);
      return resolved;
    });
  }, []);

  const handleSetSessions = useCallback(
    (newSessions: FocusSession[] | ((prev: FocusSession[]) => FocusSession[])) => {
      setSessions((prev) => {
        const resolved = typeof newSessions === 'function' ? newSessions(prev) : newSessions;
        saveSessionsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetDailyPlans = useCallback(
    (newPlans: DailyPlan[] | ((prev: DailyPlan[]) => DailyPlan[])) => {
      setDailyPlans((prev) => {
        const resolved = typeof newPlans === 'function' ? newPlans(prev) : newPlans;
        savePlansToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetSubjectRecords = useCallback(
    (newRecords: SubjectRecord[] | ((prev: SubjectRecord[]) => SubjectRecord[])) => {
      setSubjectRecords((prev) => {
        const resolved = typeof newRecords === 'function' ? newRecords(prev) : newRecords;
        saveSubjectRecordsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetChapters = useCallback(
    (newChapters: SyllabusChapter[] | ((prev: SyllabusChapter[]) => SyllabusChapter[])) => {
      setChapters((prev) => {
        const resolved = typeof newChapters === 'function' ? newChapters(prev) : newChapters;
        saveChaptersToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetTopics = useCallback(
    (newTopics: SyllabusTopic[] | ((prev: SyllabusTopic[]) => SyllabusTopic[])) => {
      setTopics((prev) => {
        const resolved = typeof newTopics === 'function' ? newTopics(prev) : newTopics;
        saveTopicsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetAssignments = useCallback(
    (newItems: Assignment[] | ((prev: Assignment[]) => Assignment[])) => {
      setAssignments((prev) => {
        const resolved = typeof newItems === 'function' ? newItems(prev) : newItems;
        saveAssignmentsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetTimetable = useCallback(
    (newEntries: TimetableEntry[] | ((prev: TimetableEntry[]) => TimetableEntry[])) => {
      setTimetable((prev) => {
        const resolved = typeof newEntries === 'function' ? newEntries(prev) : newEntries;
        saveTimetableToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetExams = useCallback(
    (newExams: ExamRecord[] | ((prev: ExamRecord[]) => ExamRecord[])) => {
      setExams((prev) => {
        const resolved = typeof newExams === 'function' ? newExams(prev) : newExams;
        saveExamsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetNotes = useCallback(
    (newNotes: NoteRecord[] | ((prev: NoteRecord[]) => NoteRecord[])) => {
      setNotes((prev) => {
        const resolved = typeof newNotes === 'function' ? newNotes(prev) : newNotes;
        saveNotesToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetFlashcardDecks = useCallback(
    (newDecks: FlashcardDeck[] | ((prev: FlashcardDeck[]) => FlashcardDeck[])) => {
      setFlashcardDecks((prev) => {
        const resolved = typeof newDecks === 'function' ? newDecks(prev) : newDecks;
        saveFlashcardDecksToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetFlashcards = useCallback(
    (newCards: Flashcard[] | ((prev: Flashcard[]) => Flashcard[])) => {
      setFlashcards((prev) => {
        const resolved = typeof newCards === 'function' ? newCards(prev) : newCards;
        saveFlashcardsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetReviewEvents = useCallback(
    (newEvents: ReviewEvent[] | ((prev: ReviewEvent[]) => ReviewEvent[])) => {
      setReviewEvents((prev) => {
        const resolved = typeof newEvents === 'function' ? newEvents(prev) : newEvents;
        saveReviewEventsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetQuizzes = useCallback((newQuizzes: Quiz[] | ((prev: Quiz[]) => Quiz[])) => {
    setQuizzes((prev) => {
      const resolved = typeof newQuizzes === 'function' ? newQuizzes(prev) : newQuizzes;
      saveQuizzesToStorage(resolved);
      return resolved;
    });
  }, []);

  const handleSetQuizQuestions = useCallback(
    (newQuestions: QuizQuestion[] | ((prev: QuizQuestion[]) => QuizQuestion[])) => {
      setQuizQuestions((prev) => {
        const resolved = typeof newQuestions === 'function' ? newQuestions(prev) : newQuestions;
        saveQuizQuestionsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetQuizAttempts = useCallback(
    (newAttempts: QuizAttempt[] | ((prev: QuizAttempt[]) => QuizAttempt[])) => {
      setQuizAttempts((prev) => {
        const resolved = typeof newAttempts === 'function' ? newAttempts(prev) : newAttempts;
        saveQuizAttemptsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetStudyMaterials = useCallback(
    (newMaterials: StudyMaterial[] | ((prev: StudyMaterial[]) => StudyMaterial[])) => {
      setStudyMaterials((prev) => {
        const resolved = typeof newMaterials === 'function' ? newMaterials(prev) : newMaterials;
        saveStudyMaterialsToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const handleSetRecentLearning = useCallback(
    (
      newRecent:
        | RecentLearningEntry[]
        | ((prev: RecentLearningEntry[]) => RecentLearningEntry[])
    ) => {
      setRecentLearning((prev) => {
        const resolved = typeof newRecent === 'function' ? newRecent(prev) : newRecent;
        saveRecentLearningToStorage(resolved);
        return resolved;
      });
    },
    []
  );

  const syncNow = useCallback(async () => {
    if (!currentUser) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('syncing');
    try {
      const res = await flushSyncQueue(currentUser.uid, (remaining) => {
        setPendingSyncCount(remaining);
      });
      if (res.success) {
        setSyncStatus('synced');
        setLastSyncedAt(new Date());
        setPendingSyncCount(0);
      } else {
        setSyncStatus('error');
        setPendingSyncCount(getStoredSyncQueue().length);
      }
    } catch {
      setSyncStatus('error');
    }
  }, [currentUser]);

  // Listen for online / offline events
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (currentUser) {
        setSyncStatus('syncing');
        syncNow();
      } else {
        setSyncStatus('synced');
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = setInterval(() => {
      if (navigator.onLine && currentUser && getStoredSyncQueue().length > 0) {
        syncNow();
      }
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [currentUser, syncNow]);

  const updateSettings = useCallback(
    (newSettings: Partial<UserSettings>) => {
      setSettings((prev) => {
        const updated = { ...prev, ...newSettings };
        saveSettingsToStorage(updated);
        if (currentUser) {
          syncSettingsToFirestore(currentUser.uid, updated).catch(() => {
            refreshQueueCount();
          });
        }
        return updated;
      });
    },
    [currentUser, refreshQueueCount]
  );

  const addSubject = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setLegacySubjectNames((prev) => {
      if (prev.includes(trimmed)) return prev;
      const updated = [...prev, trimmed];
      saveSubjectsToStorage(updated);
      return updated;
    });
  }, []);

  // Safe one-time idempotent backfill of legacy subject strings in existing tasks/sessions -> SubjectRecords
  useEffect(() => {
    if (localBackfillDoneRef.current) return;
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(LEGACY_SUBJ_BACKFILL_KEY) === 'true') {
      localBackfillDoneRef.current = true;
      return;
    }

    const currentTasks = loadTasksFromStorage();
    const currentSessions = loadSessionsFromStorage();
    const currentRecords = loadSubjectRecordsFromStorage();

    if (currentTasks.length === 0 && currentSessions.length === 0) {
      localBackfillDoneRef.current = true;
      return;
    }

    const byLowerName = new Map<string, SubjectRecord>();
    currentRecords.forEach((sr) => byLowerName.set(sr.name.trim().toLowerCase(), sr));

    const newRecords: SubjectRecord[] = [...currentRecords];
    const nowIso = new Date().toISOString();

    const ensureSubjectForName = (rawName: string): SubjectRecord => {
      const clean = (rawName || 'General Study').trim() || 'General Study';
      const existing = byLowerName.get(clean.toLowerCase());
      if (existing) return existing;
      const created: SubjectRecord = {
        id: `subj-legacy-${slugifySubject(clean)}`,
        name: clean,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      byLowerName.set(clean.toLowerCase(), created);
      newRecords.push(created);
      return created;
    };

    let tasksChanged = false;
    const patchedTasks = currentTasks.map((t) => {
      if (t.subjectId) return t;
      const sr = ensureSubjectForName(t.subject);
      tasksChanged = true;
      return { ...t, subjectId: sr.id };
    });

    let sessionsChanged = false;
    const patchedSessions = currentSessions.map((s) => {
      if (s.subjectId) return s;
      const sr = ensureSubjectForName(s.subject);
      sessionsChanged = true;
      return { ...s, subjectId: sr.id };
    });

    if (newRecords.length !== currentRecords.length) {
      handleSetSubjectRecords(newRecords);
    }
    if (tasksChanged) handleSetTasks(patchedTasks);
    if (sessionsChanged) handleSetSessions(patchedSessions);

    localStorage.setItem(LEGACY_SUBJ_BACKFILL_KEY, 'true');
    localBackfillDoneRef.current = true;
  }, [handleSetSubjectRecords, handleSetTasks, handleSetSessions]);

  // Monitor Firebase Auth state & run one-time migration + real-time listeners
  useEffect(() => {
    let unsubTasks: (() => void) | undefined;
    let unsubSessions: (() => void) | undefined;
    let unsubPlans: (() => void) | undefined;
    let unsubSettings: (() => void) | undefined;
    let unsubSubjects: (() => void) | undefined;
    let unsubAssignments: (() => void) | undefined;
    let unsubTimetable: (() => void) | undefined;
    let unsubExams: (() => void) | undefined;
    let unsubNotes: (() => void) | undefined;
    let unsubDecks: (() => void) | undefined;
    let unsubReviews: (() => void) | undefined;
    let unsubQuizzes: (() => void) | undefined;
    let unsubAttempts: (() => void) | undefined;
    let unsubMaterials: (() => void) | undefined;
    let cancelled = false;
    let authSeq = 0;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      const seq = ++authSeq;
      unsubTasks?.();
      unsubSessions?.();
      unsubPlans?.();
      unsubSettings?.();
      unsubSubjects?.();
      unsubAssignments?.();
      unsubTimetable?.();
      unsubExams?.();
      unsubNotes?.();
      unsubDecks?.();
      unsubReviews?.();
      unsubQuizzes?.();
      unsubAttempts?.();
      unsubMaterials?.();

      setCurrentUser(user);
      setAuthLoading(false);

      if (!user) {
        migrationReadyUidRef.current = null;
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
        return;
      }

      syncUserProfileToFirestore(user.uid, user.email || 'user@focusforge0.xyz', {
        displayName: user.displayName || undefined,
        photoURL: user.photoURL || undefined,
        dailyGoalMinutes: settings.dailyGoalMinutes,
        weeklyGoalMinutes: settings.weeklyGoalMinutes,
      }).catch(() => {});

      if (
        user.displayName &&
        (!settings.studentName || settings.studentName === 'Student' || settings.studentName === 'Alex')
      ) {
        setSettings((prev) => {
          const updated = { ...prev, studentName: user.displayName!.split(' ')[0] };
          saveSettingsToStorage(updated);
          return updated;
        });
      }

      // Idempotent local-to-cloud migration (core + academic + learning)
      await runOneTimeLocalMigration(
        user.uid,
        loadTasksFromStorage(),
        loadSessionsFromStorage(),
        loadPlansFromStorage(),
        loadSettingsFromStorage(),
        {
          subjectRecords: loadSubjectRecordsFromStorage(),
          chapters: loadChaptersFromStorage(),
          topics: loadTopicsFromStorage(),
          assignments: loadAssignmentsFromStorage(),
          timetable: loadTimetableFromStorage(),
          exams: loadExamsFromStorage(),
        },
        {
          notes: loadNotesFromStorage(),
          flashcardDecks: loadFlashcardDecksFromStorage(),
          flashcards: loadFlashcardsFromStorage(),
          reviewEvents: loadReviewEventsFromStorage(),
          quizzes: loadQuizzesFromStorage(),
          quizQuestions: loadQuizQuestionsFromStorage(),
          quizAttempts: loadQuizAttemptsFromStorage(),
          studyMaterials: loadStudyMaterialsFromStorage(),
        }
      );
      if (cancelled || seq !== authSeq) return;
      migrationReadyUidRef.current = user.uid;

      await flushSyncQueue(user.uid, (remaining) => setPendingSyncCount(remaining));
      if (cancelled || seq !== authSeq) return;
      setLastSyncedAt(new Date());
      setSyncStatus(navigator.onLine ? 'synced' : 'offline');

      unsubTasks = subscribeToUserTasks(user.uid, (firestoreTasks) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetTasks(firestoreTasks);
          firestoreTasks.forEach((t) => {
            if (t.subject) addSubject(t.subject);
          });
        }
      });

      unsubSessions = subscribeToUserSessions(user.uid, (firestoreSessions) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetSessions(firestoreSessions);
        }
      });

      unsubPlans = subscribeToUserDailyPlans(user.uid, (firestorePlans) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetDailyPlans(firestorePlans);
        }
      });

      unsubSubjects = subscribeToUserSubjects(user.uid, async (firestoreSubjects) => {
        if (migrationReadyUidRef.current !== user.uid) return;
        handleSetSubjectRecords(firestoreSubjects);
        firestoreSubjects.forEach((s) => addSubject(s.name));

        const hasPendingSyllabus = getStoredSyncQueue().some(
          (q) => q.type.includes('CHAPTER') || q.type.includes('TOPIC')
        );
        if (navigator.onLine && !hasPendingSyllabus) {
          if (firestoreSubjects.length === 0) {
            handleSetChapters([]);
            handleSetTopics([]);
          } else {
            const tree = await fetchSyllabusTreeForSubjects(
              user.uid,
              firestoreSubjects.map((s) => s.id)
            );
            if (!cancelled && migrationReadyUidRef.current === user.uid) {
              handleSetChapters(tree.chapters);
              handleSetTopics(tree.topics);
            }
          }
        }
      });

      unsubAssignments = subscribeToUserAssignments(user.uid, (firestoreAssignments) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetAssignments(firestoreAssignments);
        }
      });

      unsubTimetable = subscribeToUserTimetable(user.uid, (firestoreTimetable) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetTimetable(firestoreTimetable);
        }
      });

      unsubExams = subscribeToUserExams(user.uid, (firestoreExams) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetExams(firestoreExams);
        }
      });

      unsubNotes = subscribeToUserNotes(user.uid, (firestoreNotes) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetNotes(firestoreNotes);
        }
      });

      unsubDecks = subscribeToUserFlashcardDecks(user.uid, async (firestoreDecks) => {
        if (migrationReadyUidRef.current !== user.uid) return;
        handleSetFlashcardDecks(firestoreDecks);
        const hasPendingCards = getStoredSyncQueue().some(
          (q) => q.type === 'UPSERT_CARD' || q.type === 'DELETE_CARD'
        );
        if (navigator.onLine && !hasPendingCards) {
          if (firestoreDecks.length === 0) {
            handleSetFlashcards([]);
          } else {
            const fetchedCards = await fetchCardsForDecks(
              user.uid,
              firestoreDecks.map((d) => d.id)
            );
            if (!cancelled && migrationReadyUidRef.current === user.uid) {
              handleSetFlashcards(fetchedCards);
            }
          }
        }
      });

      unsubReviews = subscribeToUserReviewEvents(user.uid, (firestoreEvents) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetReviewEvents(firestoreEvents);
        }
      });

      unsubQuizzes = subscribeToUserQuizzes(user.uid, async (firestoreQuizzes) => {
        if (migrationReadyUidRef.current !== user.uid) return;
        handleSetQuizzes(firestoreQuizzes);
        const hasPendingQuestions = getStoredSyncQueue().some(
          (q) => q.type === 'UPSERT_QUIZ_QUESTION' || q.type === 'DELETE_QUIZ_QUESTION'
        );
        if (navigator.onLine && !hasPendingQuestions) {
          if (firestoreQuizzes.length === 0) {
            handleSetQuizQuestions([]);
          } else {
            const fetchedQuestions = await fetchQuestionsForQuizzes(
              user.uid,
              firestoreQuizzes.map((q) => q.id)
            );
            if (!cancelled && migrationReadyUidRef.current === user.uid) {
              handleSetQuizQuestions(fetchedQuestions);
            }
          }
        }
      });

      unsubAttempts = subscribeToUserQuizAttempts(user.uid, (firestoreAttempts) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetQuizAttempts(firestoreAttempts);
        }
      });

      unsubMaterials = subscribeToUserStudyMaterials(user.uid, (firestoreMaterials) => {
        if (migrationReadyUidRef.current === user.uid) {
          handleSetStudyMaterials(firestoreMaterials);
        }
      });

      unsubSettings = subscribeToUserSettings(user.uid, (cloudSettings) => {
        setSettings((prev) => {
          const merged: UserSettings = {
            ...prev,
            ...Object.fromEntries(
              Object.entries(cloudSettings).filter(([, v]) => v !== undefined)
            ),
          };
          saveSettingsToStorage(merged);
          return merged;
        });
      });
    });

    return () => {
      cancelled = true;
      unsubscribeAuth();
      unsubTasks?.();
      unsubSessions?.();
      unsubPlans?.();
      unsubSettings?.();
      unsubSubjects?.();
      unsubAssignments?.();
      unsubTimetable?.();
      unsubExams?.();
      unsubNotes?.();
      unsubDecks?.();
      unsubReviews?.();
      unsubQuizzes?.();
      unsubAttempts?.();
      unsubMaterials?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync theme class with document element
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [settings.theme]);

  useEffect(() => {
    if ((currentUser || guestMode) && !settings.onboarded) {
      setOnboardingModalOpen(true);
    }
  }, [currentUser, guestMode, settings.onboarded]);

  useEffect(() => {
    if (!currentUser || !isOnline) return;
    const todayKey = formatDateKey(new Date());
    const todayMinutes = getTodayFocusMinutes(sessions);
    const todaySessions = getTodayCompletedSessionCount(sessions);
    const todayTasksDone = tasks.filter(
      (t) => t.completed && t.completedAt && formatDateKey(new Date(t.completedAt)) === todayKey
    ).length;

    const timer = setTimeout(() => {
      syncDailyStatsSnapshot(
        currentUser.uid,
        todayKey,
        todayMinutes,
        todaySessions,
        todayTasksDone,
        settings.dailyGoalMinutes || 120
      ).catch(() => {});
    }, 1500);

    return () => clearTimeout(timer);
  }, [currentUser, isOnline, sessions, tasks, settings.dailyGoalMinutes]);

  // Auth helpers
  const parseAuthError = (err: unknown): string => {
    if (err && typeof err === 'object' && 'code' in err) {
      const code = String((err as { code: string }).code);
      switch (code) {
        case 'auth/email-already-in-use':
          return 'An account with this email address already exists. Sign in instead.';
        case 'auth/invalid-email':
          return 'Please enter a valid email address.';
        case 'auth/weak-password':
          return 'Password must be at least 6 characters.';
        case 'auth/user-not-found':
          return 'No account found with this email address.';
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          return 'Incorrect email or password.';
        case 'auth/operation-not-allowed':
          return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication -> Sign-in method.';
        case 'auth/unauthorized-domain':
          return 'This domain is not authorized in Firebase Auth Settings. Add focusforge0.xyz in Firebase Console.';
        case 'auth/popup-closed-by-user':
          return 'Sign-in window was closed before completing authentication.';
        case 'auth/too-many-requests':
          return 'Too many attempts. Please wait a moment and try again.';
        case 'auth/requires-recent-login':
          return 'For security, please re-enter your password or sign in again before deleting your account.';
        default:
          return (err as { message?: string }).message || 'Authentication error occurred.';
      }
    }
    return err instanceof Error ? err.message : 'Authentication error occurred.';
  };

  const signInWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      await signInWithPopup(auth, googleProvider);
      exitGuestMode();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    displayName?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName?.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
        updateSettings({ studentName: displayName.trim() });
      }
      await syncUserProfileToFirestore(cred.user.uid, cred.user.email || email.trim(), {
        displayName: displayName?.trim() || undefined,
        dailyGoalMinutes: settings.dailyGoalMinutes,
        weeklyGoalMinutes: settings.weeklyGoalMinutes,
        createdAt: new Date().toISOString(),
      }).catch(() => {});
      exitGuestMode();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      exitGuestMode();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const clearLocalSessionState = () => {
    clearSyncQueue();
    resetAllStorageData();
    clearActiveTimerStorage();
    setTasks([]);
    setSessions([]);
    setDailyPlans([]);
    setSubjectRecords([]);
    setChapters([]);
    setTopics([]);
    setAssignments([]);
    setTimetable([]);
    setExams([]);
    setNotes([]);
    setFlashcardDecks([]);
    setFlashcards([]);
    setReviewEvents([]);
    setQuizzes([]);
    setQuizQuestions([]);
    setQuizAttempts([]);
    setStudyMaterials([]);
    setRecentLearning([]);
    setSelectedSubjectId(null);
    setSelectedChapterId(null);
    setSelectedExamId(null);
    setSelectedNoteId(null);
    setSelectedDeckId(null);
    setSelectedQuizId(null);
    setSelectedMaterialId(null);
    setSelectedTaskForTimer(null);
    setPendingSyncCount(0);
    setCurrentUser(null);
    exitGuestMode();
  };

  const signOutUser = async () => {
    try {
      await signOut(auth);
      clearLocalSessionState();
      setSyncStatus('synced');
    } catch (err) {
      console.error('Failed to sign out', err);
    }
  };

  const updateUserProfileInfo = async (
    displayName: string,
    avatarFile?: File,
    onProgress?: (percent: number) => void
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'You must be signed in to update your profile.' };
    const cleanName = displayName.trim();
    let photoURL = currentUser.photoURL || undefined;

    if (avatarFile) {
      const uploadRes = await uploadProfileAvatar(currentUser.uid, avatarFile, onProgress);
      if (!uploadRes.success || !uploadRes.url) {
        return { success: false, error: uploadRes.error || 'Avatar upload failed.' };
      }
      photoURL = uploadRes.url;
    }

    try {
      await updateProfile(currentUser, {
        displayName: cleanName || currentUser.displayName || undefined,
        photoURL: photoURL ?? null,
      });
      await currentUser.reload();
      setCurrentUser(auth.currentUser);
      await syncUserProfileToFirestore(currentUser.uid, currentUser.email || 'user@focusforge0.xyz', {
        displayName: cleanName || undefined,
        photoURL,
      });
      if (cleanName) {
        updateSettings({ studentName: cleanName });
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const removeUserAvatar = async (): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'Not signed in.' };
    try {
      const storageRes = await deleteProfileAvatar(currentUser.uid);
      if (!storageRes.success) {
        return { success: false, error: storageRes.error };
      }
      await updateProfile(currentUser, { photoURL: '' });
      await currentUser.reload();
      setCurrentUser(auth.currentUser);
      await syncUserProfileToFirestore(currentUser.uid, currentUser.email || 'user@focusforge0.xyz', {
        photoURL: '',
      });
      return { success: true };
    } catch (err) {
      return { success: false, error: parseAuthError(err) };
    }
  };

  const deleteUserAccount = async (
    currentPassword?: string
  ): Promise<{ success: boolean; requiresReauth?: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'No signed-in user.' };
    try {
      const isPasswordProvider = currentUser.providerData.some((p) => p.providerId === 'password');
      if (currentPassword && currentUser.email && isPasswordProvider) {
        const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
        await reauthenticateWithCredential(currentUser, credential);
      }

      await deleteAllUserCloudData(currentUser.uid);
      await deleteProfileAvatar(currentUser.uid).catch(() => {});
      await deleteUser(currentUser);
      clearLocalSessionState();
      return { success: true };
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'auth/requires-recent-login') {
        const isGoogleOnly =
          !currentUser.providerData.some((p) => p.providerId === 'password') &&
          currentUser.providerData.some((p) => p.providerId === 'google.com');
        if (isGoogleOnly) {
          try {
            await reauthenticateWithPopup(currentUser, googleProvider);
            await deleteAllUserCloudData(currentUser.uid);
            await deleteProfileAvatar(currentUser.uid).catch(() => {});
            await deleteUser(currentUser);
            clearLocalSessionState();
            return { success: true };
          } catch (reauthErr) {
            return { success: false, error: parseAuthError(reauthErr) };
          }
        }
        return {
          success: false,
          requiresReauth: true,
          error: 'Please enter your current password to confirm account deletion.',
        };
      }
      return { success: false, error: parseAuthError(err) };
    }
  };

  // =========================================================================
  // Deep-link helpers & Recent Learning tracking
  // =========================================================================
  const recordRecentLearningAccess = useCallback(
    (entry: Omit<RecentLearningEntry, 'accessedAt'>) => {
      const next: RecentLearningEntry = {
        ...entry,
        accessedAt: new Date().toISOString(),
      };
      handleSetRecentLearning((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(item.resourceType === entry.resourceType && item.resourceId === entry.resourceId)
        );
        return [next, ...filtered].slice(0, 12);
      });
    },
    [handleSetRecentLearning]
  );

  const openSubjectDetail = useCallback((subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedChapterId(null);
    setActiveTab('subjects');
  }, []);

  const openChapterDetail = useCallback((subjectId: string, chapterId: string) => {
    setSelectedSubjectId(subjectId);
    setSelectedChapterId(chapterId);
    setActiveTab('subjects');
  }, []);

  const openExamDetail = useCallback((examId: string) => {
    setSelectedExamId(examId);
    setActiveTab('exams');
  }, []);

  const openNoteDetail = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveTab('notes');
  }, []);

  const openDeckDetail = useCallback((deckId: string) => {
    setFlashcardsInitialView('decks');
    setSelectedDeckId(deckId);
    setActiveTab('flashcards');
  }, []);

  const openDailyRevision = useCallback(() => {
    setSelectedDeckId(null);
    setFlashcardsInitialView('revision');
    setActiveTab('flashcards');
  }, []);

  const openQuizDetail = useCallback((quizId: string) => {
    setSelectedQuizId(quizId);
    setActiveTab('quizzes');
  }, []);

  const openMaterialDetail = useCallback((materialId: string) => {
    setSelectedMaterialId(materialId);
    setActiveTab('materials');
  }, []);

  // =========================================================================
  // Tasks & Sessions CRUD (with Assignment two-way sync)
  // =========================================================================
  const addTask = useCallback(
    (data: AddTaskInput): Task => {
      const nowIso = new Date().toISOString();
      const matchedSubj = data.subjectId
        ? subjectRecords.find((s) => s.id === data.subjectId)
        : subjectRecords.find((s) => s.name.toLowerCase() === (data.subject || '').trim().toLowerCase());

      const newTask: Task = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: data.title.trim(),
        description: data.description?.trim() || undefined,
        subject: matchedSubj?.name || data.subject.trim() || 'General Study',
        subjectId: matchedSubj?.id || data.subjectId || undefined,
        chapterId: data.chapterId || undefined,
        assignmentId: data.assignmentId || undefined,
        examId: data.examId || undefined,
        taskType: data.taskType || 'study',
        priority: data.priority,
        estimatedDuration: Number(data.estimatedDuration) || 25,
        deadline: data.deadline || undefined,
        plannedDate: data.plannedDate || undefined,
        subtasks: data.subtasks && data.subtasks.length > 0 ? data.subtasks : undefined,
        recurrence: data.recurrence || 'none',
        completed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      handleSetTasks((prev) => [newTask, ...prev]);

      if (currentUser) {
        syncTaskToFirestore(currentUser.uid, newTask)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      if (newTask.subject) {
        addSubject(newTask.subject);
      }
      return newTask;
    },
    [currentUser, subjectRecords, handleSetTasks, refreshQueueCount, addSubject]
  );

  const updateTask = useCallback(
    (updatedTask: Task) => {
      const nowIso = new Date().toISOString();
      const matchedSubj = updatedTask.subjectId
        ? subjectRecords.find((s) => s.id === updatedTask.subjectId)
        : subjectRecords.find(
            (s) => s.name.toLowerCase() === (updatedTask.subject || '').trim().toLowerCase()
          );

      const stamped: Task = {
        ...updatedTask,
        subject: matchedSubj?.name || updatedTask.subject,
        subjectId: matchedSubj?.id || updatedTask.subjectId,
        updatedAt: nowIso,
      };
      handleSetTasks((prev) => prev.map((t) => (t.id === stamped.id ? stamped : t)));
      if (selectedTaskForTimer?.id === stamped.id) {
        setSelectedTaskForTimer(stamped);
      }
      if (currentUser) {
        syncTaskToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }

      // Sync back to paired Assignment if this task represents an assignment
      if (stamped.assignmentId) {
        handleSetAssignments((prev) =>
          prev.map((a) => {
            if (a.id !== stamped.assignmentId && a.linkedTaskId !== stamped.id) return a;
            const nextStatus: AssignmentStatus = stamped.completed
              ? 'submitted'
              : a.status === 'submitted'
              ? 'in_progress'
              : a.status;
            const syncedAssign: Assignment = {
              ...a,
              title: stamped.title,
              description: stamped.description,
              subjectId: stamped.subjectId || a.subjectId,
              subjectName: stamped.subject || a.subjectName,
              chapterId: stamped.chapterId,
              dueDate: stamped.deadline || a.dueDate,
              priority: stamped.priority,
              estimatedDuration: stamped.estimatedDuration,
              status: nextStatus,
              updatedAt: nowIso,
            };
            if (currentUser) {
              syncAssignmentToFirestore(currentUser.uid, syncedAssign)
                .catch(console.error)
                .finally(() => refreshQueueCount());
            }
            return syncedAssign;
          })
        );
      }
    },
    [
      currentUser,
      subjectRecords,
      handleSetTasks,
      handleSetAssignments,
      selectedTaskForTimer,
      refreshQueueCount,
    ]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const target = tasks.find((t) => t.id === id);
      handleSetTasks((prev) => prev.filter((t) => t.id !== id));
      if (selectedTaskForTimer?.id === id) {
        setSelectedTaskForTimer(null);
      }
      if (currentUser) {
        deleteTaskFromFirestore(currentUser.uid, id)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }

      if (target?.assignmentId) {
        const assignId = target.assignmentId;
        handleSetAssignments((prev) => prev.filter((a) => a.id !== assignId && a.linkedTaskId !== id));
        if (currentUser) {
          deleteAssignmentFromFirestore(currentUser.uid, assignId)
            .catch(console.error)
            .finally(() => refreshQueueCount());
        }
      }
    },
    [tasks, currentUser, handleSetTasks, handleSetAssignments, selectedTaskForTimer, refreshQueueCount]
  );

  const toggleTask = useCallback(
    (id: string) => {
      let nextRecurring: Task | null = null;
      let toggledTarget: Task | null = null;
      const nowIso = new Date().toISOString();

      handleSetTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const nextCompleted = !t.completed;
          const updated: Task = {
            ...t,
            completed: nextCompleted,
            completedAt: nextCompleted ? nowIso : undefined,
            updatedAt: nowIso,
          };
          toggledTarget = updated;

          if (nextCompleted && t.recurrence && t.recurrence !== 'none') {
            const nextDate = getNextRecurringDate(t.deadline || t.plannedDate, t.recurrence);
            nextRecurring = {
              ...t,
              id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              completed: false,
              completedAt: undefined,
              deadline: t.deadline ? nextDate : undefined,
              plannedDate: t.plannedDate ? nextDate : !t.deadline ? nextDate : undefined,
              subtasks: t.subtasks?.map((st) => ({ ...st, completed: false })),
              createdAt: nowIso,
              updatedAt: nowIso,
            };
          }

          if (currentUser) {
            syncTaskToFirestore(currentUser.uid, updated)
              .catch(console.error)
              .finally(() => refreshQueueCount());
          }
          return updated;
        })
      );

      // Sync completion state back to linked Assignment
      if (toggledTarget && (toggledTarget as Task).assignmentId) {
        const resolvedTask = toggledTarget as Task;
        handleSetAssignments((prev) =>
          prev.map((a) => {
            if (a.id !== resolvedTask.assignmentId && a.linkedTaskId !== resolvedTask.id) return a;
            const nextStatus: AssignmentStatus = resolvedTask.completed
              ? 'submitted'
              : 'in_progress';
            const updatedAssign: Assignment = { ...a, status: nextStatus, updatedAt: nowIso };
            if (currentUser) {
              syncAssignmentToFirestore(currentUser.uid, updatedAssign)
                .catch(console.error)
                .finally(() => refreshQueueCount());
            }
            return updatedAssign;
          })
        );
      }

      if (nextRecurring) {
        const created = nextRecurring as Task;
        handleSetTasks((prev) => [created, ...prev]);
        if (currentUser) {
          syncTaskToFirestore(currentUser.uid, created)
            .catch(console.error)
            .finally(() => refreshQueueCount());
        }
      }
    },
    [currentUser, handleSetTasks, handleSetAssignments, refreshQueueCount]
  );

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      handleSetTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId || !t.subtasks) return t;
          const updated: Task = {
            ...t,
            subtasks: t.subtasks.map((st) =>
              st.id === subtaskId ? { ...st, completed: !st.completed } : st
            ),
            updatedAt: new Date().toISOString(),
          };
          if (currentUser) {
            syncTaskToFirestore(currentUser.uid, updated)
              .catch(console.error)
              .finally(() => refreshQueueCount());
          }
          return updated;
        })
      );
    },
    [currentUser, handleSetTasks, refreshQueueCount]
  );

  const assignTaskToDate = useCallback(
    (taskId: string, dateKey: string | undefined) => {
      handleSetTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          const updated: Task = {
            ...t,
            plannedDate: dateKey,
            updatedAt: new Date().toISOString(),
          };
          if (currentUser) {
            syncTaskToFirestore(currentUser.uid, updated)
              .catch(console.error)
              .finally(() => refreshQueueCount());
          }
          return updated;
        })
      );
    },
    [currentUser, handleSetTasks, refreshQueueCount]
  );

  const saveSession = useCallback(
    (sessionData: Omit<FocusSession, 'id'>): FocusSession => {
      const matchedSubj = sessionData.subjectId
        ? subjectRecords.find((s) => s.id === sessionData.subjectId)
        : subjectRecords.find(
            (s) => s.name.toLowerCase() === (sessionData.subject || '').trim().toLowerCase()
          );

      const newSession: FocusSession = {
        ...sessionData,
        subject: matchedSubj?.name || sessionData.subject,
        subjectId: matchedSubj?.id || sessionData.subjectId,
        id: `session-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };

      handleSetSessions((prev) => [newSession, ...prev]);

      if (currentUser) {
        syncSessionToFirestore(currentUser.uid, newSession)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newSession;
    },
    [currentUser, subjectRecords, handleSetSessions, refreshQueueCount]
  );

  const deleteSession = useCallback(
    (id: string) => {
      handleSetSessions((prev) => prev.filter((s) => s.id !== id));
      if (currentUser) {
        deleteSessionFromFirestore(currentUser.uid, id)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetSessions, refreshQueueCount]
  );

  // =========================================================================
  // Study Planner Actions
  // =========================================================================
  const getPlanForDate = useCallback(
    (dateKey: string): DailyPlan => {
      const found = dailyPlans.find((p) => p.date === dateKey || p.id === dateKey);
      if (found) return found;
      return {
        id: dateKey,
        date: dateKey,
        goalMinutes: settings.dailyGoalMinutes || 120,
        notes: '',
        activities: [],
        updatedAt: new Date().toISOString(),
      };
    },
    [dailyPlans, settings.dailyGoalMinutes]
  );

  const upsertDailyPlan = useCallback(
    (plan: DailyPlan) => {
      const stamped: DailyPlan = {
        ...plan,
        id: plan.date,
        updatedAt: new Date().toISOString(),
      };
      handleSetDailyPlans((prev) => {
        const exists = prev.some((p) => p.date === stamped.date);
        return exists
          ? prev.map((p) => (p.date === stamped.date ? stamped : p))
          : [stamped, ...prev];
      });
      if (currentUser) {
        syncDailyPlanToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetDailyPlans, refreshQueueCount]
  );

  const addPlannedActivity = useCallback(
    (dateKey: string, activity: Omit<PlannedActivity, 'id'>) => {
      const current = getPlanForDate(dateKey);
      const matchedSubj = activity.subjectId
        ? subjectRecords.find((s) => s.id === activity.subjectId)
        : subjectRecords.find(
            (s) => s.name.toLowerCase() === (activity.subject || '').trim().toLowerCase()
          );

      const newAct: PlannedActivity = {
        ...activity,
        subject: matchedSubj?.name || activity.subject,
        subjectId: matchedSubj?.id || activity.subjectId,
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      const sorted = [...current.activities, newAct].sort((a, b) =>
        a.startTime.localeCompare(b.startTime)
      );
      upsertDailyPlan({ ...current, activities: sorted });
    },
    [getPlanForDate, upsertDailyPlan, subjectRecords]
  );

  const updatePlannedActivity = useCallback(
    (dateKey: string, updated: PlannedActivity) => {
      const current = getPlanForDate(dateKey);
      const matchedSubj = updated.subjectId
        ? subjectRecords.find((s) => s.id === updated.subjectId)
        : subjectRecords.find(
            (s) => s.name.toLowerCase() === (updated.subject || '').trim().toLowerCase()
          );

      const normalized: PlannedActivity = {
        ...updated,
        subject: matchedSubj?.name || updated.subject,
        subjectId: matchedSubj?.id || updated.subjectId,
      };
      const sorted = current.activities
        .map((a) => (a.id === normalized.id ? normalized : a))
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      upsertDailyPlan({ ...current, activities: sorted });
    },
    [getPlanForDate, upsertDailyPlan, subjectRecords]
  );

  const togglePlannedActivity = useCallback(
    (dateKey: string, activityId: string) => {
      const current = getPlanForDate(dateKey);
      upsertDailyPlan({
        ...current,
        activities: current.activities.map((a) =>
          a.id === activityId ? { ...a, completed: !a.completed } : a
        ),
      });
    },
    [getPlanForDate, upsertDailyPlan]
  );

  const deletePlannedActivity = useCallback(
    (dateKey: string, activityId: string) => {
      const current = getPlanForDate(dateKey);
      upsertDailyPlan({
        ...current,
        activities: current.activities.filter((a) => a.id !== activityId),
      });
    },
    [getPlanForDate, upsertDailyPlan]
  );

  const updateDailyPlanMeta = useCallback(
    (dateKey: string, goalMinutes: number, notes?: string) => {
      const current = getPlanForDate(dateKey);
      upsertDailyPlan({
        ...current,
        goalMinutes: Math.max(15, goalMinutes),
        notes,
      });
    },
    [getPlanForDate, upsertDailyPlan]
  );

  // =========================================================================
  // Academic Actions: Subjects, Syllabus, Assignments, Timetable, Exams
  // =========================================================================
  const addSubjectRecord = useCallback(
    (data: AddSubjectInput): SubjectRecord => {
      const nowIso = new Date().toISOString();
      const newSubj: SubjectRecord = {
        id: `subj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: data.name.trim(),
        code: data.code?.trim() || undefined,
        teacherName: data.teacherName?.trim() || undefined,
        description: data.description?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetSubjectRecords((prev) =>
        [...prev, newSubj].sort((a, b) => a.name.localeCompare(b.name))
      );
      addSubject(newSubj.name);
      if (currentUser) {
        syncSubjectToFirestore(currentUser.uid, newSubj)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newSubj;
    },
    [currentUser, handleSetSubjectRecords, addSubject, refreshQueueCount]
  );

  const updateSubjectRecord = useCallback(
    (updated: SubjectRecord) => {
      const nowIso = new Date().toISOString();
      const stamped: SubjectRecord = {
        ...updated,
        name: updated.name.trim(),
        code: updated.code?.trim() || undefined,
        teacherName: updated.teacherName?.trim() || undefined,
        description: updated.description?.trim() || undefined,
        updatedAt: nowIso,
      };

      const prevSubj = subjectRecords.find((s) => s.id === stamped.id);
      const nameChanged = prevSubj && prevSubj.name !== stamped.name;

      handleSetSubjectRecords((prev) =>
        prev.map((s) => (s.id === stamped.id ? stamped : s)).sort((a, b) => a.name.localeCompare(b.name))
      );
      if (currentUser) {
        syncSubjectToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }

      if (nameChanged) {
        addSubject(stamped.name);
        // Cascade rename to cached names using stable subjectId
        handleSetTasks((prev) =>
          prev.map((t) => {
            if (t.subjectId !== stamped.id && t.subject !== prevSubj.name) return t;
            const nextTask = { ...t, subjectId: stamped.id, subject: stamped.name, updatedAt: nowIso };
            if (currentUser) syncTaskToFirestore(currentUser.uid, nextTask).catch(console.error);
            return nextTask;
          })
        );
        handleSetAssignments((prev) =>
          prev.map((a) => {
            if (a.subjectId !== stamped.id) return a;
            const nextA = { ...a, subjectName: stamped.name, updatedAt: nowIso };
            if (currentUser) syncAssignmentToFirestore(currentUser.uid, nextA).catch(console.error);
            return nextA;
          })
        );
        handleSetTimetable((prev) =>
          prev.map((tt) => {
            if (tt.subjectId !== stamped.id) return tt;
            const nextTt = { ...tt, subjectName: stamped.name, updatedAt: nowIso };
            if (currentUser) syncTimetableToFirestore(currentUser.uid, nextTt).catch(console.error);
            return nextTt;
          })
        );
        handleSetExams((prev) =>
          prev.map((ex) => {
            if (ex.subjectId !== stamped.id) return ex;
            const nextEx = { ...ex, subjectName: stamped.name, updatedAt: nowIso };
            if (currentUser) syncExamToFirestore(currentUser.uid, nextEx).catch(console.error);
            return nextEx;
          })
        );
        handleSetSessions((prev) =>
          prev.map((s) => {
            if (s.subjectId !== stamped.id) return s;
            const nextS = { ...s, subject: stamped.name };
            if (currentUser) syncSessionToFirestore(currentUser.uid, nextS).catch(console.error);
            return nextS;
          })
        );
        handleSetDailyPlans((prev) =>
          prev.map((p) => {
            const hasSubj = p.activities.some((act) => act.subjectId === stamped.id);
            if (!hasSubj) return p;
            const nextP: DailyPlan = {
              ...p,
              activities: p.activities.map((act) =>
                act.subjectId === stamped.id ? { ...act, subject: stamped.name } : act
              ),
              updatedAt: nowIso,
            };
            if (currentUser) syncDailyPlanToFirestore(currentUser.uid, nextP).catch(console.error);
            return nextP;
          })
        );
        refreshQueueCount();
      }
    },
    [
      currentUser,
      subjectRecords,
      handleSetSubjectRecords,
      handleSetTasks,
      handleSetAssignments,
      handleSetTimetable,
      handleSetExams,
      handleSetSessions,
      handleSetDailyPlans,
      addSubject,
      refreshQueueCount,
    ]
  );

  const deleteSubjectRecord = useCallback(
    (subjectId: string) => {
      const removedAssignIds = new Set(
        assignments.filter((a) => a.subjectId === subjectId).map((a) => a.id)
      );
      const removedExamIds = new Set(
        exams.filter((e) => e.subjectId === subjectId).map((e) => e.id)
      );
      const removedChapIds = new Set(
        chapters.filter((c) => c.subjectId === subjectId).map((c) => c.id)
      );
      const nowIso = new Date().toISOString();

      handleSetSubjectRecords((prev) => prev.filter((s) => s.id !== subjectId));
      handleSetChapters((prev) => prev.filter((c) => c.subjectId !== subjectId));
      handleSetTopics((prev) => prev.filter((t) => t.subjectId !== subjectId));

      // Remove subject's assignments, timetable slots, and exams
      handleSetAssignments((prev) => prev.filter((a) => a.subjectId !== subjectId));
      handleSetTimetable((prev) => {
        prev
          .filter((tt) => tt.subjectId === subjectId)
          .forEach(
            (tt) => currentUser && deleteTimetableFromFirestore(currentUser.uid, tt.id).catch(console.error)
          );
        return prev.filter((tt) => tt.subjectId !== subjectId);
      });
      handleSetExams((prev) => {
        prev
          .filter((ex) => ex.subjectId === subjectId)
          .forEach(
            (ex) => currentUser && deleteExamFromFirestore(currentUser.uid, ex.id).catch(console.error)
          );
        return prev.filter((ex) => ex.subjectId !== subjectId);
      });

      if (currentUser) {
        removedAssignIds.forEach((aid) =>
          deleteAssignmentFromFirestore(currentUser.uid, aid).catch(console.error)
        );
      }

      // Remove assignment-linked tasks, unlink general tasks from deleted subjectId
      handleSetTasks((prev) => {
        const next: Task[] = [];
        for (const t of prev) {
          if (t.assignmentId && removedAssignIds.has(t.assignmentId)) {
            if (currentUser) deleteTaskFromFirestore(currentUser.uid, t.id).catch(console.error);
            continue;
          }
          if (t.subjectId === subjectId || (t.examId && removedExamIds.has(t.examId))) {
            const patched: Task = {
              ...t,
              subjectId: undefined,
              chapterId: undefined,
              examId: t.examId && removedExamIds.has(t.examId) ? undefined : t.examId,
              updatedAt: nowIso,
            };
            if (currentUser) syncTaskToFirestore(currentUser.uid, patched).catch(console.error);
            next.push(patched);
          } else {
            next.push(t);
          }
        }
        return next;
      });

      // Unlink subject & chapter references from Learning Workspace records without losing user study content
      handleSetNotes((prev) =>
        prev.map((n) => {
          if (n.subjectId !== subjectId && !(n.chapterId && removedChapIds.has(n.chapterId))) {
            return n;
          }
          const patched: NoteRecord = {
            ...n,
            subjectId: n.subjectId === subjectId ? undefined : n.subjectId,
            chapterId: undefined,
            topicId: undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncNoteToFirestore(currentUser.uid, patched).catch(console.error);
          return patched;
        })
      );

      handleSetFlashcardDecks((prev) =>
        prev.map((d) => {
          if (d.subjectId !== subjectId && !(d.chapterId && removedChapIds.has(d.chapterId))) {
            return d;
          }
          const patched: FlashcardDeck = {
            ...d,
            subjectId: d.subjectId === subjectId ? undefined : d.subjectId,
            chapterId: undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncFlashcardDeckToFirestore(currentUser.uid, patched).catch(console.error);
          return patched;
        })
      );

      handleSetFlashcards((prev) =>
        prev.map((c) => {
          if (c.subjectId !== subjectId && !(c.chapterId && removedChapIds.has(c.chapterId))) {
            return c;
          }
          const patched: Flashcard = {
            ...c,
            subjectId: c.subjectId === subjectId ? undefined : c.subjectId,
            chapterId: undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncFlashcardToFirestore(currentUser.uid, patched).catch(console.error);
          return patched;
        })
      );

      handleSetQuizzes((prev) =>
        prev.map((q) => {
          if (q.subjectId !== subjectId && !(q.chapterId && removedChapIds.has(q.chapterId))) {
            return q;
          }
          const patched: Quiz = {
            ...q,
            subjectId: q.subjectId === subjectId ? undefined : q.subjectId,
            chapterId: undefined,
            topicId: undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncQuizToFirestore(currentUser.uid, patched).catch(console.error);
          return patched;
        })
      );

      handleSetStudyMaterials((prev) =>
        prev.map((m) => {
          if (m.subjectId !== subjectId && !(m.chapterId && removedChapIds.has(m.chapterId))) {
            return m;
          }
          const patched: StudyMaterial = {
            ...m,
            subjectId: m.subjectId === subjectId ? undefined : m.subjectId,
            chapterId: undefined,
            topicId: undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncStudyMaterialToFirestore(currentUser.uid, patched).catch(console.error);
          return patched;
        })
      );

      handleSetRecentLearning((prev) =>
        prev.map((item) =>
          item.subjectId === subjectId ? { ...item, subjectId: undefined } : item
        )
      );

      if (selectedSubjectId === subjectId) {
        setSelectedSubjectId(null);
      }
      if (selectedChapterId && removedChapIds.has(selectedChapterId)) {
        setSelectedChapterId(null);
      }
      if (selectedExamId && removedExamIds.has(selectedExamId)) {
        setSelectedExamId(null);
      }

      if (currentUser) {
        deleteSubjectFromFirestore(currentUser.uid, subjectId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [
      assignments,
      exams,
      chapters,
      currentUser,
      selectedSubjectId,
      selectedChapterId,
      selectedExamId,
      handleSetSubjectRecords,
      handleSetChapters,
      handleSetTopics,
      handleSetAssignments,
      handleSetTimetable,
      handleSetExams,
      handleSetTasks,
      handleSetNotes,
      handleSetFlashcardDecks,
      handleSetFlashcards,
      handleSetQuizzes,
      handleSetStudyMaterials,
      handleSetRecentLearning,
      refreshQueueCount,
    ]
  );

  const bumpSubjectTimestamp = useCallback(
    (subjectId: string) => {
      const subj = subjectRecords.find((s) => s.id === subjectId);
      if (!subj) return;
      const updated = { ...subj, updatedAt: new Date().toISOString() };
      handleSetSubjectRecords((prev) => prev.map((s) => (s.id === subjectId ? updated : s)));
      if (currentUser) {
        syncSubjectToFirestore(currentUser.uid, updated).catch(console.error);
      }
    },
    [subjectRecords, currentUser, handleSetSubjectRecords]
  );

  const addChapter = useCallback(
    (data: AddChapterInput): SyllabusChapter => {
      const nowIso = new Date().toISOString();
      const newChap: SyllabusChapter = {
        id: `chap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        subjectId: data.subjectId,
        title: data.title.trim(),
        chapterNumber: data.chapterNumber,
        notes: data.notes?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetChapters((prev) =>
        [...prev, newChap].sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999))
      );
      if (currentUser) {
        syncChapterToFirestore(currentUser.uid, newChap)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(data.subjectId);
      return newChap;
    },
    [currentUser, handleSetChapters, refreshQueueCount, bumpSubjectTimestamp]
  );

  const updateChapter = useCallback(
    (chapter: SyllabusChapter) => {
      const stamped: SyllabusChapter = {
        ...chapter,
        title: chapter.title.trim(),
        notes: chapter.notes?.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetChapters((prev) =>
        prev
          .map((c) => (c.id === stamped.id ? stamped : c))
          .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999))
      );
      if (currentUser) {
        syncChapterToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(stamped.subjectId);
    },
    [currentUser, handleSetChapters, refreshQueueCount, bumpSubjectTimestamp]
  );

  const deleteChapter = useCallback(
    (subjectId: string, chapterId: string) => {
      const nowIso = new Date().toISOString();
      handleSetChapters((prev) => prev.filter((c) => c.id !== chapterId));
      handleSetTopics((prev) => prev.filter((t) => t.chapterId !== chapterId));
      handleSetExams((prev) =>
        prev.map((ex) => {
          if (!ex.chapterIds.includes(chapterId)) return ex;
          const updated = {
            ...ex,
            chapterIds: ex.chapterIds.filter((id) => id !== chapterId),
            updatedAt: nowIso,
          };
          if (currentUser) syncExamToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );

      // Unlink deleted chapterId from Tasks, Assignments & Release 2 learning entities
      handleSetTasks((prev) =>
        prev.map((t) => {
          if (t.chapterId !== chapterId) return t;
          const updated: Task = { ...t, chapterId: undefined, updatedAt: nowIso };
          if (currentUser) syncTaskToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetAssignments((prev) =>
        prev.map((a) => {
          if (a.chapterId !== chapterId) return a;
          const updated: Assignment = { ...a, chapterId: undefined, topicId: undefined, updatedAt: nowIso };
          if (currentUser) syncAssignmentToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetNotes((prev) =>
        prev.map((n) => {
          if (n.chapterId !== chapterId) return n;
          const updated: NoteRecord = { ...n, chapterId: undefined, topicId: undefined, updatedAt: nowIso };
          if (currentUser) syncNoteToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetFlashcardDecks((prev) =>
        prev.map((d) => {
          if (d.chapterId !== chapterId) return d;
          const updated: FlashcardDeck = { ...d, chapterId: undefined, updatedAt: nowIso };
          if (currentUser) syncFlashcardDeckToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetFlashcards((prev) =>
        prev.map((c) => {
          if (c.chapterId !== chapterId) return c;
          const updated: Flashcard = { ...c, chapterId: undefined, updatedAt: nowIso };
          if (currentUser) syncFlashcardToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetQuizzes((prev) =>
        prev.map((q) => {
          if (q.chapterId !== chapterId) return q;
          const updated: Quiz = { ...q, chapterId: undefined, topicId: undefined, updatedAt: nowIso };
          if (currentUser) syncQuizToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );
      handleSetStudyMaterials((prev) =>
        prev.map((m) => {
          if (m.chapterId !== chapterId) return m;
          const updated: StudyMaterial = { ...m, chapterId: undefined, topicId: undefined, updatedAt: nowIso };
          if (currentUser) syncStudyMaterialToFirestore(currentUser.uid, updated).catch(console.error);
          return updated;
        })
      );

      if (selectedChapterId === chapterId) {
        setSelectedChapterId(null);
      }
      if (currentUser) {
        deleteChapterFromFirestore(currentUser.uid, subjectId, chapterId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(subjectId);
    },
    [
      currentUser,
      selectedChapterId,
      handleSetChapters,
      handleSetTopics,
      handleSetExams,
      handleSetTasks,
      handleSetAssignments,
      handleSetNotes,
      handleSetFlashcardDecks,
      handleSetFlashcards,
      handleSetQuizzes,
      handleSetStudyMaterials,
      refreshQueueCount,
      bumpSubjectTimestamp,
    ]
  );

  const markChapterCompleted = useCallback(
    (subjectId: string, chapterId: string, completed = true) => {
      const targetStatus: TopicStatus = completed ? 'completed' : 'not_started';
      const nowIso = new Date().toISOString();
      handleSetTopics((prev) =>
        prev.map((t) => {
          if (t.chapterId !== chapterId) return t;
          if (t.status === targetStatus) return t;
          const updated = { ...t, status: targetStatus, updatedAt: nowIso };
          if (currentUser) {
            syncTopicToFirestore(currentUser.uid, updated).catch(console.error);
          }
          return updated;
        })
      );
      bumpSubjectTimestamp(subjectId);
      refreshQueueCount();
    },
    [currentUser, handleSetTopics, bumpSubjectTimestamp, refreshQueueCount]
  );

  const addTopic = useCallback(
    (data: AddTopicInput): SyllabusTopic => {
      const nowIso = new Date().toISOString();
      const newTopic: SyllabusTopic = {
        id: `topic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        subjectId: data.subjectId,
        chapterId: data.chapterId,
        title: data.title.trim(),
        status: data.status || 'not_started',
        notes: data.notes?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetTopics((prev) => [...prev, newTopic]);
      if (currentUser) {
        syncTopicToFirestore(currentUser.uid, newTopic)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(data.subjectId);
      return newTopic;
    },
    [currentUser, handleSetTopics, refreshQueueCount, bumpSubjectTimestamp]
  );

  const updateTopic = useCallback(
    (topic: SyllabusTopic) => {
      const stamped: SyllabusTopic = {
        ...topic,
        title: topic.title.trim(),
        notes: topic.notes?.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetTopics((prev) => prev.map((t) => (t.id === stamped.id ? stamped : t)));
      if (currentUser) {
        syncTopicToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(stamped.subjectId);
    },
    [currentUser, handleSetTopics, refreshQueueCount, bumpSubjectTimestamp]
  );

  const setTopicStatus = useCallback(
    (topicId: string, status: TopicStatus) => {
      const target = topics.find((t) => t.id === topicId);
      if (!target) return;
      const stamped: SyllabusTopic = {
        ...target,
        status,
        updatedAt: new Date().toISOString(),
      };
      handleSetTopics((prev) => prev.map((t) => (t.id === topicId ? stamped : t)));
      if (currentUser) {
        syncTopicToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(stamped.subjectId);
    },
    [topics, currentUser, handleSetTopics, refreshQueueCount, bumpSubjectTimestamp]
  );

  const deleteTopic = useCallback(
    (topicId: string) => {
      const target = topics.find((t) => t.id === topicId);
      if (!target) return;
      handleSetTopics((prev) => prev.filter((t) => t.id !== topicId));
      if (currentUser) {
        deleteTopicFromFirestore(currentUser.uid, target.subjectId, target.chapterId, topicId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      bumpSubjectTimestamp(target.subjectId);
    },
    [topics, currentUser, handleSetTopics, refreshQueueCount, bumpSubjectTimestamp]
  );

  // Assignment Manager <-> Task Manager Unified Sync
  const addAssignment = useCallback(
    (data: AddAssignmentInput): Assignment => {
      const nowIso = new Date().toISOString();
      const subj = subjectRecords.find((s) => s.id === data.subjectId);
      const subjectName = subj?.name || 'General Study';
      const assignId = `assign-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const taskId = `task-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isSubmitted = data.status === 'submitted';

      const newAssignment: Assignment = {
        id: assignId,
        title: data.title.trim(),
        description: data.description?.trim() || undefined,
        subjectId: data.subjectId,
        subjectName,
        chapterId: data.chapterId || undefined,
        topicId: data.topicId || undefined,
        dueDate: data.dueDate,
        priority: data.priority,
        status: data.status,
        estimatedDuration: Number(data.estimatedDuration) || 45,
        linkedTaskId: taskId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const pairedTask: Task = {
        id: taskId,
        title: newAssignment.title,
        description: newAssignment.description,
        subject: subjectName,
        subjectId: data.subjectId,
        chapterId: data.chapterId || undefined,
        assignmentId: assignId,
        taskType: 'assignment',
        priority: data.priority,
        estimatedDuration: newAssignment.estimatedDuration,
        deadline: data.dueDate,
        plannedDate: data.dueDate === formatDateKey(new Date()) ? data.dueDate : undefined,
        completed: isSubmitted,
        completedAt: isSubmitted ? nowIso : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      handleSetAssignments((prev) =>
        [newAssignment, ...prev].sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      );
      handleSetTasks((prev) => [pairedTask, ...prev]);

      if (currentUser) {
        syncAssignmentToFirestore(currentUser.uid, newAssignment).catch(console.error);
        syncTaskToFirestore(currentUser.uid, pairedTask)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newAssignment;
    },
    [subjectRecords, currentUser, handleSetAssignments, handleSetTasks, refreshQueueCount]
  );

  const updateAssignment = useCallback(
    (updated: Assignment) => {
      const nowIso = new Date().toISOString();
      const subj = subjectRecords.find((s) => s.id === updated.subjectId);
      const subjectName = subj?.name || updated.subjectName || 'General Study';
      const stamped: Assignment = {
        ...updated,
        title: updated.title.trim(),
        description: updated.description?.trim() || undefined,
        subjectName,
        updatedAt: nowIso,
      };

      handleSetAssignments((prev) =>
        prev
          .map((a) => (a.id === stamped.id ? stamped : a))
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      );
      if (currentUser) {
        syncAssignmentToFirestore(currentUser.uid, stamped).catch(console.error);
      }

      handleSetTasks((prev) =>
        prev.map((t) => {
          if (t.id !== stamped.linkedTaskId && t.assignmentId !== stamped.id) return t;
          const isSub = stamped.status === 'submitted';
          const nextTask: Task = {
            ...t,
            title: stamped.title,
            description: stamped.description,
            subject: subjectName,
            subjectId: stamped.subjectId,
            chapterId: stamped.chapterId,
            deadline: stamped.dueDate,
            priority: stamped.priority,
            estimatedDuration: stamped.estimatedDuration,
            completed: isSub,
            completedAt: isSub ? t.completedAt || nowIso : undefined,
            updatedAt: nowIso,
          };
          if (currentUser) syncTaskToFirestore(currentUser.uid, nextTask).catch(console.error);
          return nextTask;
        })
      );
      refreshQueueCount();
    },
    [subjectRecords, currentUser, handleSetAssignments, handleSetTasks, refreshQueueCount]
  );

  const setAssignmentStatus = useCallback(
    (assignmentId: string, status: AssignmentStatus) => {
      const target = assignments.find((a) => a.id === assignmentId);
      if (!target) return;
      updateAssignment({ ...target, status });
    },
    [assignments, updateAssignment]
  );

  const deleteAssignment = useCallback(
    (assignmentId: string) => {
      const target = assignments.find((a) => a.id === assignmentId);
      handleSetAssignments((prev) => prev.filter((a) => a.id !== assignmentId));
      if (currentUser) {
        deleteAssignmentFromFirestore(currentUser.uid, assignmentId).catch(console.error);
      }

      handleSetTasks((prev) => {
        const next: Task[] = [];
        for (const t of prev) {
          if (t.assignmentId === assignmentId || (target?.linkedTaskId && t.id === target.linkedTaskId)) {
            if (currentUser) deleteTaskFromFirestore(currentUser.uid, t.id).catch(console.error);
            continue;
          }
          next.push(t);
        }
        return next;
      });
      refreshQueueCount();
    },
    [assignments, currentUser, handleSetAssignments, handleSetTasks, refreshQueueCount]
  );

  // Timetable CRUD
  const addTimetableEntry = useCallback(
    (data: AddTimetableInput): TimetableEntry => {
      const nowIso = new Date().toISOString();
      const subj = subjectRecords.find((s) => s.id === data.subjectId);
      const entry: TimetableEntry = {
        id: `tt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        subjectId: data.subjectId,
        subjectName: subj?.name || 'Subject',
        teacherName: data.teacherName?.trim() || subj?.teacherName || undefined,
        location: data.location?.trim() || undefined,
        dayOfWeek: data.dayOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        recurring: data.recurring,
        specificDate: data.recurring ? undefined : data.specificDate,
        notes: data.notes?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetTimetable((prev) => [...prev, entry]);
      if (currentUser) {
        syncTimetableToFirestore(currentUser.uid, entry)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return entry;
    },
    [subjectRecords, currentUser, handleSetTimetable, refreshQueueCount]
  );

  const updateTimetableEntry = useCallback(
    (entry: TimetableEntry) => {
      const subj = subjectRecords.find((s) => s.id === entry.subjectId);
      const stamped: TimetableEntry = {
        ...entry,
        subjectName: subj?.name || entry.subjectName,
        teacherName: entry.teacherName?.trim() || undefined,
        location: entry.location?.trim() || undefined,
        specificDate: entry.recurring ? undefined : entry.specificDate,
        notes: entry.notes?.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetTimetable((prev) => prev.map((e) => (e.id === stamped.id ? stamped : e)));
      if (currentUser) {
        syncTimetableToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [subjectRecords, currentUser, handleSetTimetable, refreshQueueCount]
  );

  const deleteTimetableEntry = useCallback(
    (id: string) => {
      handleSetTimetable((prev) => prev.filter((e) => e.id !== id));
      if (currentUser) {
        deleteTimetableFromFirestore(currentUser.uid, id)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetTimetable, refreshQueueCount]
  );

  // Exams CRUD & Revision Task
  const addExam = useCallback(
    (data: AddExamInput): ExamRecord => {
      const nowIso = new Date().toISOString();
      const subj = subjectRecords.find((s) => s.id === data.subjectId);
      const exam: ExamRecord = {
        id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: data.title.trim(),
        subjectId: data.subjectId,
        subjectName: subj?.name || 'Subject',
        examDate: data.examDate,
        startTime: data.startTime?.trim() || undefined,
        maxMarks: data.maxMarks,
        location: data.location?.trim() || undefined,
        chapterIds: data.chapterIds || [],
        notes: data.notes?.trim() || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetExams((prev) => [...prev, exam].sort((a, b) => a.examDate.localeCompare(b.examDate)));
      if (currentUser) {
        syncExamToFirestore(currentUser.uid, exam)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return exam;
    },
    [subjectRecords, currentUser, handleSetExams, refreshQueueCount]
  );

  const updateExam = useCallback(
    (exam: ExamRecord) => {
      const subj = subjectRecords.find((s) => s.id === exam.subjectId);
      const stamped: ExamRecord = {
        ...exam,
        title: exam.title.trim(),
        subjectName: subj?.name || exam.subjectName,
        location: exam.location?.trim() || undefined,
        notes: exam.notes?.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetExams((prev) =>
        prev.map((e) => (e.id === stamped.id ? stamped : e)).sort((a, b) => a.examDate.localeCompare(b.examDate))
      );
      if (currentUser) {
        syncExamToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [subjectRecords, currentUser, handleSetExams, refreshQueueCount]
  );

  const deleteExam = useCallback(
    (id: string) => {
      handleSetExams((prev) => prev.filter((e) => e.id !== id));
      if (selectedExamId === id) {
        setSelectedExamId(null);
      }
      if (currentUser) {
        deleteExamFromFirestore(currentUser.uid, id)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, selectedExamId, handleSetExams, refreshQueueCount]
  );

  const createRevisionTaskForChapter = useCallback(
    (subjectId: string, chapterId: string, examId?: string): Task | null => {
      const subj = subjectRecords.find((s) => s.id === subjectId);
      const chap = chapters.find((c) => c.id === chapterId);
      if (!subj || !chap) return null;
      const exam = examId ? exams.find((e) => e.id === examId) : undefined;
      const chapPrefix = chap.chapterNumber !== undefined ? `Ch ${chap.chapterNumber}: ` : '';
      const todayKey = formatDateKey(new Date());

      return addTask({
        title: `Revise ${chapPrefix}${chap.title}`,
        description: exam ? `Exam preparation for ${exam.title}` : `Syllabus chapter revision`,
        subject: subj.name,
        subjectId: subj.id,
        chapterId: chap.id,
        examId: exam?.id,
        taskType: 'revision',
        priority: 'high',
        estimatedDuration: 45,
        deadline: exam?.examDate,
        plannedDate: todayKey,
      });
    },
    [subjectRecords, chapters, exams, addTask]
  );

  // =========================================================================
  // Release 2: Learning Workspace CRUD (Notes, Flashcards, Quizzes, Materials)
  // =========================================================================
  const addNote = useCallback(
    (data: AddNoteInput = {}): NoteRecord => {
      const nowIso = new Date().toISOString();
      const safeHtml = sanitizeRichHtml(data.contentHtml || '<p></p>');
      const plainText = stripHtmlToText(safeHtml);
      const newNote: NoteRecord = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: (data.title || '').trim() || 'Untitled Note',
        contentHtml: safeHtml,
        plainText,
        subjectId: data.subjectId || undefined,
        chapterId: data.chapterId || undefined,
        topicId: data.topicId || undefined,
        tags: (data.tags || []).map((t) => t.trim()).filter(Boolean).slice(0, 20),
        pinned: Boolean(data.pinned),
        favorite: Boolean(data.favorite),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetNotes((prev) => [newNote, ...prev]);
      recordRecentLearningAccess({
        resourceType: 'note',
        resourceId: newNote.id,
        title: newNote.title,
        subjectId: newNote.subjectId,
      });
      if (currentUser) {
        syncNoteToFirestore(currentUser.uid, newNote)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newNote;
    },
    [currentUser, handleSetNotes, recordRecentLearningAccess, refreshQueueCount]
  );

  const updateNote = useCallback(
    (note: NoteRecord) => {
      const nowIso = new Date().toISOString();
      const safeHtml = sanitizeRichHtml(note.contentHtml || '');
      const plainText = stripHtmlToText(safeHtml);
      const stamped: NoteRecord = {
        ...note,
        title: (note.title || '').trim() || 'Untitled Note',
        contentHtml: safeHtml,
        plainText,
        subjectId: note.subjectId || undefined,
        chapterId: note.chapterId || undefined,
        topicId: note.topicId || undefined,
        tags: (note.tags || []).map((t) => t.trim()).filter(Boolean).slice(0, 20),
        updatedAt: nowIso,
      };
      handleSetNotes((prev) =>
        prev
          .map((n) => (n.id === stamped.id ? stamped : n))
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      );
      handleSetRecentLearning((prev) =>
        prev.map((item) =>
          item.resourceType === 'note' && item.resourceId === stamped.id
            ? { ...item, title: stamped.title, subjectId: stamped.subjectId }
            : item
        )
      );
      if (currentUser) {
        syncNoteToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetNotes, handleSetRecentLearning, refreshQueueCount]
  );

  const duplicateNote = useCallback(
    (noteId: string): NoteRecord | null => {
      const source = notes.find((n) => n.id === noteId);
      if (!source) return null;
      return addNote({
        title: `${source.title} (Copy)`,
        contentHtml: source.contentHtml,
        subjectId: source.subjectId,
        chapterId: source.chapterId,
        topicId: source.topicId,
        tags: [...source.tags],
        pinned: false,
        favorite: false,
      });
    },
    [notes, addNote]
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      handleSetNotes((prev) => prev.filter((n) => n.id !== noteId));
      handleSetRecentLearning((prev) =>
        prev.filter((item) => !(item.resourceType === 'note' && item.resourceId === noteId))
      );
      if (selectedNoteId === noteId) {
        setSelectedNoteId(null);
      }
      if (currentUser) {
        deleteNoteFromFirestore(currentUser.uid, noteId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, selectedNoteId, handleSetNotes, handleSetRecentLearning, refreshQueueCount]
  );

  const addFlashcardDeck = useCallback(
    (data: AddFlashcardDeckInput): FlashcardDeck => {
      const nowIso = new Date().toISOString();
      const newDeck: FlashcardDeck = {
        id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: data.title.trim() || 'Untitled Deck',
        description: data.description?.trim() || undefined,
        subjectId: data.subjectId || undefined,
        chapterId: data.chapterId || undefined,
        tags: (data.tags || []).map((t) => t.trim()).filter(Boolean).slice(0, 20),
        cardCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetFlashcardDecks((prev) => [newDeck, ...prev]);
      recordRecentLearningAccess({
        resourceType: 'deck',
        resourceId: newDeck.id,
        title: newDeck.title,
        subjectId: newDeck.subjectId,
      });
      if (currentUser) {
        syncFlashcardDeckToFirestore(currentUser.uid, newDeck)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newDeck;
    },
    [currentUser, handleSetFlashcardDecks, recordRecentLearningAccess, refreshQueueCount]
  );

  const updateFlashcardDeck = useCallback(
    (deck: FlashcardDeck) => {
      const stamped: FlashcardDeck = {
        ...deck,
        title: deck.title.trim() || 'Untitled Deck',
        description: deck.description?.trim() || undefined,
        subjectId: deck.subjectId || undefined,
        chapterId: deck.chapterId || undefined,
        tags: (deck.tags || []).map((t) => t.trim()).filter(Boolean).slice(0, 20),
        updatedAt: new Date().toISOString(),
      };
      handleSetFlashcardDecks((prev) => prev.map((d) => (d.id === stamped.id ? stamped : d)));
      handleSetRecentLearning((prev) =>
        prev.map((item) =>
          item.resourceType === 'deck' && item.resourceId === stamped.id
            ? { ...item, title: stamped.title, subjectId: stamped.subjectId }
            : item
        )
      );
      if (currentUser) {
        syncFlashcardDeckToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetFlashcardDecks, handleSetRecentLearning, refreshQueueCount]
  );

  const duplicateFlashcardDeck = useCallback(
    (deckId: string): FlashcardDeck | null => {
      const source = flashcardDecks.find((d) => d.id === deckId);
      if (!source) return null;
      const nowIso = new Date().toISOString();
      const sourceCards = flashcards
        .filter((c) => c.deckId === deckId)
        .sort((a, b) => a.orderIndex - b.orderIndex);

      const newDeck: FlashcardDeck = {
        id: `deck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: `${source.title} (Copy)`,
        description: source.description,
        subjectId: source.subjectId,
        chapterId: source.chapterId,
        tags: [...source.tags],
        cardCount: sourceCards.length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const clonedCards: Flashcard[] = sourceCards.map((c, idx) => ({
        id: `card-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        deckId: newDeck.id,
        subjectId: newDeck.subjectId,
        chapterId: newDeck.chapterId,
        front: c.front,
        back: c.back,
        explanation: c.explanation,
        imageUrl: c.imageUrl,
        difficulty: c.difficulty,
        orderIndex: idx,
        reviewCount: 0,
        repetitionState: 'new',
        intervalDays: 0,
        easeFactor: 2.5,
        createdAt: nowIso,
        updatedAt: nowIso,
      }));

      handleSetFlashcardDecks((prev) => [newDeck, ...prev]);
      if (clonedCards.length > 0) {
        handleSetFlashcards((prev) => [...prev, ...clonedCards]);
      }

      if (currentUser) {
        // Ensure parent deck exists in Firestore before syncing nested cards (Master Gate rule)
        syncFlashcardDeckToFirestore(currentUser.uid, newDeck)
          .then(() => Promise.all(clonedCards.map((c) => syncFlashcardToFirestore(currentUser.uid, c))))
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newDeck;
    },
    [
      flashcardDecks,
      flashcards,
      currentUser,
      handleSetFlashcardDecks,
      handleSetFlashcards,
      refreshQueueCount,
    ]
  );

  const deleteFlashcardDeck = useCallback(
    (deckId: string) => {
      const deckCards = flashcards.filter((c) => c.deckId === deckId);
      deckCards.forEach((c) => {
        if (c.imageStoragePath) {
          deleteStorageObjectByPath(c.imageStoragePath).catch(() => {});
        }
      });

      handleSetFlashcardDecks((prev) => prev.filter((d) => d.id !== deckId));
      handleSetFlashcards((prev) => prev.filter((c) => c.deckId !== deckId));
      handleSetRecentLearning((prev) =>
        prev.filter((item) => !(item.resourceType === 'deck' && item.resourceId === deckId))
      );
      if (selectedDeckId === deckId) {
        setSelectedDeckId(null);
      }
      if (currentUser) {
        deleteFlashcardDeckFromFirestore(currentUser.uid, deckId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [
      flashcards,
      currentUser,
      selectedDeckId,
      handleSetFlashcardDecks,
      handleSetFlashcards,
      handleSetRecentLearning,
      refreshQueueCount,
    ]
  );

  const syncDeckCount = useCallback(
    (deckId: string, nextCount: number) => {
      const deck = flashcardDecks.find((d) => d.id === deckId);
      if (!deck) return;
      const updatedDeck: FlashcardDeck = {
        ...deck,
        cardCount: Math.max(0, nextCount),
        updatedAt: new Date().toISOString(),
      };
      handleSetFlashcardDecks((prev) => prev.map((d) => (d.id === deckId ? updatedDeck : d)));
      if (currentUser) {
        syncFlashcardDeckToFirestore(currentUser.uid, updatedDeck).catch(console.error);
      }
    },
    [flashcardDecks, currentUser, handleSetFlashcardDecks]
  );

  const addFlashcard = useCallback(
    (data: AddFlashcardInput): Flashcard => {
      const nowIso = new Date().toISOString();
      const deck = flashcardDecks.find((d) => d.id === data.deckId);
      const deckCards = flashcards.filter((c) => c.deckId === data.deckId);
      const nextOrder =
        deckCards.length > 0 ? Math.max(...deckCards.map((c) => c.orderIndex)) + 1 : 0;

      const newCard: Flashcard = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        deckId: data.deckId,
        subjectId: deck?.subjectId,
        chapterId: deck?.chapterId,
        front: data.front.trim(),
        back: data.back.trim(),
        explanation: data.explanation?.trim() || undefined,
        imageUrl: data.imageUrl ? sanitizeExternalUrl(data.imageUrl) || undefined : undefined,
        imageStoragePath: data.imageStoragePath || undefined,
        difficulty: data.difficulty || 'medium',
        orderIndex: nextOrder,
        reviewCount: 0,
        repetitionState: 'new',
        intervalDays: 0,
        easeFactor: 2.5,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      handleSetFlashcards((prev) => [...prev, newCard]);
      syncDeckCount(data.deckId, deckCards.length + 1);
      if (currentUser) {
        syncFlashcardToFirestore(currentUser.uid, newCard)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newCard;
    },
    [
      flashcardDecks,
      flashcards,
      currentUser,
      handleSetFlashcards,
      syncDeckCount,
      refreshQueueCount,
    ]
  );

  const updateFlashcard = useCallback(
    (card: Flashcard) => {
      const stamped: Flashcard = {
        ...card,
        front: card.front.trim(),
        back: card.back.trim(),
        explanation: card.explanation?.trim() || undefined,
        imageUrl: card.imageUrl ? sanitizeExternalUrl(card.imageUrl) || undefined : undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetFlashcards((prev) => prev.map((c) => (c.id === stamped.id ? stamped : c)));
      if (currentUser) {
        syncFlashcardToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetFlashcards, refreshQueueCount]
  );

  const duplicateFlashcard = useCallback(
    (cardId: string): Flashcard | null => {
      const src = flashcards.find((c) => c.id === cardId);
      if (!src) return null;
      return addFlashcard({
        deckId: src.deckId,
        front: `${src.front} (Copy)`,
        back: src.back,
        explanation: src.explanation,
        imageUrl: src.imageUrl,
        difficulty: src.difficulty,
      });
    },
    [flashcards, addFlashcard]
  );

  const deleteFlashcard = useCallback(
    (deckId: string, cardId: string) => {
      const target = flashcards.find((c) => c.id === cardId);
      if (target?.imageStoragePath) {
        deleteStorageObjectByPath(target.imageStoragePath).catch(() => {});
      }
      const remainingInDeck = flashcards.filter((c) => c.deckId === deckId && c.id !== cardId);
      handleSetFlashcards((prev) => prev.filter((c) => c.id !== cardId));
      syncDeckCount(deckId, remainingInDeck.length);
      if (currentUser) {
        deleteFlashcardFromFirestore(currentUser.uid, deckId, cardId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [flashcards, currentUser, handleSetFlashcards, syncDeckCount, refreshQueueCount]
  );

  const reorderFlashcards = useCallback(
    (deckId: string, orderedCardIds: string[]) => {
      const nowIso = new Date().toISOString();
      const indexMap = new Map(orderedCardIds.map((id, idx) => [id, idx]));
      handleSetFlashcards((prev) =>
        prev
          .map((c) => {
            if (c.deckId !== deckId) return c;
            const nextIdx = indexMap.get(c.id);
            if (nextIdx === undefined || nextIdx === c.orderIndex) return c;
            const updated: Flashcard = { ...c, orderIndex: nextIdx, updatedAt: nowIso };
            if (currentUser) syncFlashcardToFirestore(currentUser.uid, updated).catch(console.error);
            return updated;
          })
          .sort((a, b) => a.orderIndex - b.orderIndex)
      );
      refreshQueueCount();
    },
    [currentUser, handleSetFlashcards, refreshQueueCount]
  );

  const rateFlashcard = useCallback(
    (cardId: string, rating: FlashcardRating): Flashcard | null => {
      const target = flashcards.find((c) => c.id === cardId);
      if (!target) return null;
      const now = new Date();
      const schedule = scheduleNextFlashcardReview(target, rating, now);
      const updatedCard: Flashcard = {
        ...target,
        ...schedule,
        updatedAt: now.toISOString(),
      };
      const reviewEvent: ReviewEvent = {
        id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        deckId: target.deckId,
        cardId: target.id,
        subjectId: target.subjectId,
        chapterId: target.chapterId,
        rating,
        reviewedAt: now.toISOString(),
      };

      handleSetFlashcards((prev) => prev.map((c) => (c.id === cardId ? updatedCard : c)));
      handleSetReviewEvents((prev) => [reviewEvent, ...prev]);

      if (currentUser) {
        syncFlashcardToFirestore(currentUser.uid, updatedCard).catch(console.error);
        syncReviewEventToFirestore(currentUser.uid, reviewEvent)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return updatedCard;
    },
    [
      flashcards,
      currentUser,
      handleSetFlashcards,
      handleSetReviewEvents,
      refreshQueueCount,
    ]
  );

  const addQuiz = useCallback(
    (data: AddQuizInput): Quiz => {
      const nowIso = new Date().toISOString();
      const newQuiz: Quiz = {
        id: `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: data.title.trim() || 'Untitled Quiz',
        description: data.description?.trim() || undefined,
        subjectId: data.subjectId || undefined,
        chapterId: data.chapterId || undefined,
        topicId: data.topicId || undefined,
        timeLimitMinutes:
          data.timeLimitMinutes && data.timeLimitMinutes > 0
            ? Math.round(data.timeLimitMinutes)
            : undefined,
        passingPercentage:
          data.passingPercentage !== undefined
            ? Math.min(100, Math.max(0, Math.round(data.passingPercentage)))
            : 60,
        questionCount: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetQuizzes((prev) => [newQuiz, ...prev]);
      recordRecentLearningAccess({
        resourceType: 'quiz',
        resourceId: newQuiz.id,
        title: newQuiz.title,
        subjectId: newQuiz.subjectId,
      });
      if (currentUser) {
        syncQuizToFirestore(currentUser.uid, newQuiz)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newQuiz;
    },
    [currentUser, handleSetQuizzes, recordRecentLearningAccess, refreshQueueCount]
  );

  const updateQuiz = useCallback(
    (quiz: Quiz) => {
      const stamped: Quiz = {
        ...quiz,
        title: quiz.title.trim() || 'Untitled Quiz',
        description: quiz.description?.trim() || undefined,
        subjectId: quiz.subjectId || undefined,
        chapterId: quiz.chapterId || undefined,
        topicId: quiz.topicId || undefined,
        timeLimitMinutes:
          quiz.timeLimitMinutes && quiz.timeLimitMinutes > 0
            ? Math.round(quiz.timeLimitMinutes)
            : undefined,
        passingPercentage: Math.min(100, Math.max(0, Math.round(quiz.passingPercentage ?? 60))),
        updatedAt: new Date().toISOString(),
      };
      handleSetQuizzes((prev) => prev.map((q) => (q.id === stamped.id ? stamped : q)));
      handleSetRecentLearning((prev) =>
        prev.map((item) =>
          item.resourceType === 'quiz' && item.resourceId === stamped.id
            ? { ...item, title: stamped.title, subjectId: stamped.subjectId }
            : item
        )
      );
      if (currentUser) {
        syncQuizToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetQuizzes, handleSetRecentLearning, refreshQueueCount]
  );

  const deleteQuiz = useCallback(
    (quizId: string) => {
      handleSetQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      handleSetQuizQuestions((prev) => prev.filter((qq) => qq.quizId !== quizId));
      handleSetRecentLearning((prev) =>
        prev.filter((item) => !(item.resourceType === 'quiz' && item.resourceId === quizId))
      );
      if (selectedQuizId === quizId) {
        setSelectedQuizId(null);
      }
      if (currentUser) {
        deleteQuizFromFirestore(currentUser.uid, quizId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [
      currentUser,
      selectedQuizId,
      handleSetQuizzes,
      handleSetQuizQuestions,
      handleSetRecentLearning,
      refreshQueueCount,
    ]
  );

  const syncQuizCount = useCallback(
    (quizId: string, nextCount: number) => {
      const quiz = quizzes.find((q) => q.id === quizId);
      if (!quiz) return;
      const updatedQuiz: Quiz = {
        ...quiz,
        questionCount: Math.max(0, nextCount),
        updatedAt: new Date().toISOString(),
      };
      handleSetQuizzes((prev) => prev.map((q) => (q.id === quizId ? updatedQuiz : q)));
      if (currentUser) {
        syncQuizToFirestore(currentUser.uid, updatedQuiz).catch(console.error);
      }
    },
    [quizzes, currentUser, handleSetQuizzes]
  );

  const addQuizQuestion = useCallback(
    (data: AddQuizQuestionInput): QuizQuestion => {
      const nowIso = new Date().toISOString();
      const existing = quizQuestions.filter((q) => q.quizId === data.quizId);
      const nextOrder = existing.length > 0 ? Math.max(...existing.map((q) => q.orderIndex)) + 1 : 0;
      const cleanOptions =
        data.type === 'true_false'
          ? ['True', 'False']
          : data.type === 'multiple_choice'
          ? (data.options || []).map((o) => o.trim()).filter(Boolean)
          : [];

      const newQuestion: QuizQuestion = {
        id: `qq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        quizId: data.quizId,
        type: data.type,
        prompt: data.prompt.trim(),
        options: cleanOptions,
        correctAnswer: data.correctAnswer.trim(),
        explanation: data.explanation?.trim() || undefined,
        marks: Math.max(1, Number(data.marks) || 1),
        difficulty: data.difficulty || 'medium',
        orderIndex: nextOrder,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      handleSetQuizQuestions((prev) => [...prev, newQuestion]);
      syncQuizCount(data.quizId, existing.length + 1);
      if (currentUser) {
        syncQuizQuestionToFirestore(currentUser.uid, newQuestion)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return newQuestion;
    },
    [quizQuestions, currentUser, handleSetQuizQuestions, syncQuizCount, refreshQueueCount]
  );

  const updateQuizQuestion = useCallback(
    (question: QuizQuestion) => {
      const cleanOptions =
        question.type === 'true_false'
          ? ['True', 'False']
          : question.type === 'multiple_choice'
          ? (question.options || []).map((o) => o.trim()).filter(Boolean)
          : [];
      const stamped: QuizQuestion = {
        ...question,
        prompt: question.prompt.trim(),
        options: cleanOptions,
        correctAnswer: question.correctAnswer.trim(),
        explanation: question.explanation?.trim() || undefined,
        marks: Math.max(1, Number(question.marks) || 1),
        updatedAt: new Date().toISOString(),
      };
      handleSetQuizQuestions((prev) => prev.map((q) => (q.id === stamped.id ? stamped : q)));
      if (currentUser) {
        syncQuizQuestionToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetQuizQuestions, refreshQueueCount]
  );

  const deleteQuizQuestion = useCallback(
    (quizId: string, questionId: string) => {
      const remaining = quizQuestions.filter((q) => q.quizId === quizId && q.id !== questionId);
      handleSetQuizQuestions((prev) => prev.filter((q) => q.id !== questionId));
      syncQuizCount(quizId, remaining.length);
      if (currentUser) {
        deleteQuizQuestionFromFirestore(currentUser.uid, quizId, questionId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [quizQuestions, currentUser, handleSetQuizQuestions, syncQuizCount, refreshQueueCount]
  );

  const submitQuizAttempt = useCallback(
    (attemptData: Omit<QuizAttempt, 'id'>): QuizAttempt => {
      const attempt: QuizAttempt = {
        ...attemptData,
        id: `qatt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      };
      handleSetQuizAttempts((prev) => [attempt, ...prev]);
      recordRecentLearningAccess({
        resourceType: 'quiz',
        resourceId: attempt.quizId,
        title: attempt.quizTitle,
        subjectId: attempt.subjectId,
      });
      if (currentUser) {
        syncQuizAttemptToFirestore(currentUser.uid, attempt)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return attempt;
    },
    [currentUser, handleSetQuizAttempts, recordRecentLearningAccess, refreshQueueCount]
  );

  const deleteQuizAttempt = useCallback(
    (attemptId: string) => {
      handleSetQuizAttempts((prev) => prev.filter((a) => a.id !== attemptId));
      if (currentUser) {
        deleteQuizAttemptFromFirestore(currentUser.uid, attemptId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetQuizAttempts, refreshQueueCount]
  );

  const addStudyMaterial = useCallback(
    (data: AddStudyMaterialInput): StudyMaterial | null => {
      const safeUrl = sanitizeExternalUrl(data.url);
      if (!safeUrl) return null;
      const nowIso = new Date().toISOString();
      const material: StudyMaterial = {
        id: `mat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: data.title.trim() || 'Study Material',
        description: data.description?.trim() || undefined,
        type: data.type,
        subjectId: data.subjectId || undefined,
        chapterId: data.chapterId || undefined,
        topicId: data.topicId || undefined,
        url: safeUrl,
        storagePath: data.storagePath || undefined,
        fileName: data.fileName || undefined,
        fileSizeBytes: data.fileSizeBytes,
        mimeType: data.mimeType || undefined,
        pinned: Boolean(data.pinned),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      handleSetStudyMaterials((prev) => [material, ...prev]);
      recordRecentLearningAccess({
        resourceType: 'material',
        resourceId: material.id,
        title: material.title,
        subjectId: material.subjectId,
      });
      if (currentUser) {
        syncStudyMaterialToFirestore(currentUser.uid, material)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
      return material;
    },
    [currentUser, handleSetStudyMaterials, recordRecentLearningAccess, refreshQueueCount]
  );

  const updateStudyMaterial = useCallback(
    (material: StudyMaterial) => {
      const safeUrl = sanitizeExternalUrl(material.url) || material.url;
      const stamped: StudyMaterial = {
        ...material,
        title: material.title.trim() || 'Study Material',
        description: material.description?.trim() || undefined,
        url: safeUrl,
        subjectId: material.subjectId || undefined,
        chapterId: material.chapterId || undefined,
        topicId: material.topicId || undefined,
        updatedAt: new Date().toISOString(),
      };
      handleSetStudyMaterials((prev) => prev.map((m) => (m.id === stamped.id ? stamped : m)));
      handleSetRecentLearning((prev) =>
        prev.map((item) =>
          item.resourceType === 'material' && item.resourceId === stamped.id
            ? { ...item, title: stamped.title, subjectId: stamped.subjectId }
            : item
        )
      );
      if (currentUser) {
        syncStudyMaterialToFirestore(currentUser.uid, stamped)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [currentUser, handleSetStudyMaterials, handleSetRecentLearning, refreshQueueCount]
  );

  const deleteStudyMaterial = useCallback(
    (materialId: string) => {
      const target = studyMaterials.find((m) => m.id === materialId);
      if (target?.storagePath) {
        deleteStorageObjectByPath(target.storagePath).catch(() => {});
      }
      handleSetStudyMaterials((prev) => prev.filter((m) => m.id !== materialId));
      handleSetRecentLearning((prev) =>
        prev.filter((item) => !(item.resourceType === 'material' && item.resourceId === materialId))
      );
      if (selectedMaterialId === materialId) {
        setSelectedMaterialId(null);
      }
      if (currentUser) {
        deleteStudyMaterialFromFirestore(currentUser.uid, materialId)
          .catch(console.error)
          .finally(() => refreshQueueCount());
      }
    },
    [
      studyMaterials,
      currentUser,
      selectedMaterialId,
      handleSetStudyMaterials,
      handleSetRecentLearning,
      refreshQueueCount,
    ]
  );

  // =========================================================================
  // Persistent Timestamp-Based Pomodoro Timer Engine
  // =========================================================================
  const getModeDurationMs = useCallback(
    (m: TimerMode, s: UserSettings = settings) => {
      switch (m) {
        case 'focus':
          return (s.focusDurationMinutes || 25) * 60 * 1000;
        case 'short_break':
          return (s.shortBreakMinutes || 5) * 60 * 1000;
        case 'long_break':
          return (s.longBreakMinutes || 15) * 60 * 1000;
      }
    },
    [settings]
  );

  const initialTimerSnapshot = useRef<ActiveTimerSnapshot | null>(loadActiveTimerFromStorage());

  const [timerMode, setTimerMode] = useState<TimerMode>(
    () => initialTimerSnapshot.current?.mode || 'focus'
  );
  const [timerIsRunning, setTimerIsRunning] = useState<boolean>(
    () => initialTimerSnapshot.current?.isRunning || false
  );
  const [timerIsPaused, setTimerIsPaused] = useState<boolean>(
    () => initialTimerSnapshot.current?.isPaused || false
  );
  const [timerTotalMs, setTimerTotalMs] = useState<number>(
    () => initialTimerSnapshot.current?.totalMs || getModeDurationMs('focus')
  );
  const [timerRemainingMs, setTimerRemainingMs] = useState<number>(() => {
    const snap = initialTimerSnapshot.current;
    if (!snap) return getModeDurationMs('focus');
    if (snap.isRunning && !snap.isPaused && snap.targetEndTimeMs) {
      return Math.max(0, snap.targetEndTimeMs - Date.now());
    }
    return snap.remainingMs ?? getModeDurationMs(snap.mode);
  });
  const [timerSubject, setTimerSubject] = useState<string>(
    () => initialTimerSnapshot.current?.selectedSubject || subjects[0] || 'General Study'
  );
  const [timerSubjectId, setTimerSubjectId] = useState<string>(
    () => initialTimerSnapshot.current?.selectedSubjectId || ''
  );
  const [timerChapterId, setTimerChapterId] = useState<string>(
    () => initialTimerSnapshot.current?.selectedChapterId || ''
  );
  const [timerLinkedTaskId, setTimerLinkedTaskId] = useState<string>(
    () => initialTimerSnapshot.current?.linkedTaskId || ''
  );
  const [timerLearningResource, setTimerLearningResource] = useState<LearningFocusTarget | null>(() => {
    const snap = initialTimerSnapshot.current;
    if (snap?.learningResourceType && snap?.learningResourceId && snap?.learningResourceTitle) {
      return {
        type: snap.learningResourceType,
        id: snap.learningResourceId,
        title: snap.learningResourceTitle,
        subjectId: snap.selectedSubjectId,
        chapterId: snap.selectedChapterId,
      };
    }
    return null;
  });
  const [timerDistractions, setTimerDistractions] = useState<Distraction[]>(
    () => initialTimerSnapshot.current?.distractions || []
  );
  const [timerSessionNotes, setTimerSessionNotes] = useState<string>(
    () => initialTimerSnapshot.current?.sessionNotes || ''
  );
  const [pomodoroCycle, setPomodoroCycle] = useState<number>(
    () => initialTimerSnapshot.current?.pomodoroCycle || 1
  );
  const [focusModeOpen, setFocusModeOpen] = useState<boolean>(false);
  const [timerCelebration, setTimerCelebration] = useState<TimerCelebration>({
    show: false,
    duration: 0,
    mode: 'focus',
  });

  const targetEndTimeRef = useRef<number | null>(
    initialTimerSnapshot.current?.targetEndTimeMs || null
  );
  const sessionStartTimeRef = useRef<string | null>(
    initialTimerSnapshot.current?.sessionStartTime || null
  );

  const persistTimerSnapshot = useCallback(
    (overrides?: Partial<ActiveTimerSnapshot>) => {
      const snapshot: ActiveTimerSnapshot = {
        mode: timerMode,
        isRunning: timerIsRunning,
        isPaused: timerIsPaused,
        totalMs: timerTotalMs,
        remainingMs: timerRemainingMs,
        targetEndTimeMs: targetEndTimeRef.current,
        sessionStartTime: sessionStartTimeRef.current,
        selectedSubject: timerSubject,
        selectedSubjectId: timerSubjectId || undefined,
        selectedChapterId: timerChapterId || undefined,
        linkedTaskId: timerLinkedTaskId,
        learningResourceType: timerLearningResource?.type,
        learningResourceId: timerLearningResource?.id,
        learningResourceTitle: timerLearningResource?.title,
        distractions: timerDistractions,
        sessionNotes: timerSessionNotes,
        pomodoroCycle,
        savedAt: Date.now(),
        ...overrides,
      };
      saveActiveTimerToStorage(snapshot);
    },
    [
      timerMode,
      timerIsRunning,
      timerIsPaused,
      timerTotalMs,
      timerRemainingMs,
      timerSubject,
      timerSubjectId,
      timerChapterId,
      timerLinkedTaskId,
      timerLearningResource,
      timerDistractions,
      timerSessionNotes,
      pomodoroCycle,
    ]
  );

  useEffect(() => {
    persistTimerSnapshot();
  }, [persistTimerSnapshot]);

  useEffect(() => {
    if (!timerIsRunning && !timerIsPaused) {
      const ms = getModeDurationMs(timerMode);
      setTimerRemainingMs(ms);
      setTimerTotalMs(ms);
    }
  }, [timerMode, getModeDurationMs, timerIsRunning, timerIsPaused]);

  const completeCurrentTimerPhase = useCallback(() => {
    const completedMode = timerMode;
    const durationMinutes = Math.max(1, Math.round(timerTotalMs / 60000));
    const endIso =
      targetEndTimeRef.current && targetEndTimeRef.current <= Date.now()
        ? new Date(targetEndTimeRef.current).toISOString()
        : new Date().toISOString();

    if (completedMode === 'focus') {
      const currentTask = tasks.find((t) => t.id === timerLinkedTaskId);
      const startIso =
        sessionStartTimeRef.current || new Date(Date.now() - timerTotalMs).toISOString();

      saveSession({
        startTime: startIso,
        endTime: endIso,
        durationMinutes,
        subject: timerSubject,
        subjectId: currentTask?.subjectId || timerSubjectId || undefined,
        chapterId: currentTask?.chapterId || timerChapterId || undefined,
        taskId: timerLinkedTaskId || undefined,
        taskTitle: currentTask?.title || undefined,
        learningResourceType: timerLearningResource?.type,
        learningResourceId: timerLearningResource?.id,
        learningResourceTitle: timerLearningResource?.title,
        distractions: timerDistractions,
        notes: timerSessionNotes.trim() || undefined,
        completed: true,
        mode: 'focus',
      });

      if (settings.soundEnabled) playCompletionChime();
      if (settings.notificationsEnabled) {
        sendBrowserNotification(
          'Focus session complete',
          `Logged ${durationMinutes} minutes in ${timerSubject}.`
        );
      }
      setTimerCelebration({ show: true, duration: durationMinutes, mode: 'focus' });
    } else {
      if (settings.soundEnabled) playCompletionChime();
      if (settings.notificationsEnabled) {
        sendBrowserNotification(
          'Break complete',
          'Break time finished. Ready for the next focus block.'
        );
      }
      setTimerCelebration({ show: true, duration: durationMinutes, mode: completedMode });
    }

    const interval = Math.max(1, settings.longBreakInterval || 4);
    let nextMode: TimerMode = 'focus';
    let nextCycle = pomodoroCycle;

    if (completedMode === 'focus') {
      nextMode = pomodoroCycle >= interval ? 'long_break' : 'short_break';
    } else if (completedMode === 'short_break') {
      nextMode = 'focus';
      nextCycle = pomodoroCycle + 1;
    } else {
      nextMode = 'focus';
      nextCycle = 1;
    }

    const nextMs = getModeDurationMs(nextMode);
    const shouldAutoStart =
      (nextMode !== 'focus' && settings.autoStartBreak) ||
      (nextMode === 'focus' && settings.autoStartFocus);

    sessionStartTimeRef.current = shouldAutoStart ? new Date().toISOString() : null;
    targetEndTimeRef.current = shouldAutoStart ? Date.now() + nextMs : null;

    setTimerMode(nextMode);
    setPomodoroCycle(nextCycle);
    setTimerTotalMs(nextMs);
    setTimerRemainingMs(nextMs);
    setTimerDistractions([]);
    if (completedMode === 'focus') setTimerSessionNotes('');
    setTimerIsRunning(shouldAutoStart);
    setTimerIsPaused(false);
  }, [
    timerMode,
    timerTotalMs,
    tasks,
    timerLinkedTaskId,
    timerSubject,
    timerSubjectId,
    timerChapterId,
    timerLearningResource,
    timerDistractions,
    timerSessionNotes,
    saveSession,
    settings.soundEnabled,
    settings.notificationsEnabled,
    settings.longBreakInterval,
    settings.autoStartBreak,
    settings.autoStartFocus,
    pomodoroCycle,
    getModeDurationMs,
  ]);

  useEffect(() => {
    if (!timerIsRunning || timerIsPaused) return;

    const tick = () => {
      if (targetEndTimeRef.current === null) return;
      const diff = Math.max(0, targetEndTimeRef.current - Date.now());
      setTimerRemainingMs(diff);
      if (diff <= 0) {
        completeCurrentTimerPhase();
      }
    };

    tick();
    const intervalId = setInterval(tick, 250);
    const handleVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', handleVis);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVis);
    };
  }, [timerIsRunning, timerIsPaused, completeCurrentTimerPhase]);

  useEffect(() => {
    const mins = Math.floor(timerRemainingMs / 60000);
    const secs = Math.floor((timerRemainingMs % 60000) / 1000);
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    if (timerIsRunning && !timerIsPaused) {
      document.title = `(${formatted}) ${timerMode === 'focus' ? 'Focus' : 'Break'} — FocusForge`;
    } else if (timerIsPaused) {
      document.title = `(Paused ${formatted}) — FocusForge`;
    } else {
      document.title = 'FocusForge — Minimal Study & Focus Workspace';
    }
  }, [timerRemainingMs, timerIsRunning, timerIsPaused, timerMode]);

  const startTimer = useCallback(() => {
    if (settings.soundEnabled) playStartTone();
    const now = Date.now();
    targetEndTimeRef.current = now + timerRemainingMs;
    if (!sessionStartTimeRef.current) {
      sessionStartTimeRef.current = new Date(now).toISOString();
    }
    setTimerIsRunning(true);
    setTimerIsPaused(false);
  }, [settings.soundEnabled, timerRemainingMs]);

  const pauseTimer = useCallback(() => {
    if (settings.soundEnabled) playPauseTone();
    if (targetEndTimeRef.current !== null) {
      const left = Math.max(0, targetEndTimeRef.current - Date.now());
      setTimerRemainingMs(left);
      targetEndTimeRef.current = null;
    }
    setTimerIsPaused(true);
  }, [settings.soundEnabled]);

  const resumeTimer = useCallback(() => {
    if (settings.soundEnabled) playStartTone();
    targetEndTimeRef.current = Date.now() + timerRemainingMs;
    setTimerIsPaused(false);
  }, [settings.soundEnabled, timerRemainingMs]);

  const resetTimer = useCallback(() => {
    setTimerIsRunning(false);
    setTimerIsPaused(false);
    targetEndTimeRef.current = null;
    sessionStartTimeRef.current = null;
    setTimerDistractions([]);
    const ms = getModeDurationMs(timerMode);
    setTimerRemainingMs(ms);
    setTimerTotalMs(ms);
  }, [getModeDurationMs, timerMode]);

  const switchTimerMode = useCallback(
    (newMode: TimerMode) => {
      setTimerIsRunning(false);
      setTimerIsPaused(false);
      targetEndTimeRef.current = null;
      sessionStartTimeRef.current = null;
      setTimerDistractions([]);
      setTimerMode(newMode);
      const ms = getModeDurationMs(newMode);
      setTimerRemainingMs(ms);
      setTimerTotalMs(ms);
    },
    [getModeDurationMs]
  );

  const skipTimerPhase = useCallback(() => {
    const interval = Math.max(1, settings.longBreakInterval || 4);
    let nextMode: TimerMode = 'focus';
    let nextCycle = pomodoroCycle;

    if (timerMode === 'focus') {
      nextMode = pomodoroCycle >= interval ? 'long_break' : 'short_break';
    } else if (timerMode === 'short_break') {
      nextMode = 'focus';
      nextCycle = pomodoroCycle + 1;
    } else {
      nextMode = 'focus';
      nextCycle = 1;
    }

    setTimerIsRunning(false);
    setTimerIsPaused(false);
    targetEndTimeRef.current = null;
    sessionStartTimeRef.current = null;
    setTimerDistractions([]);
    setTimerMode(nextMode);
    setPomodoroCycle(nextCycle);
    const ms = getModeDurationMs(nextMode);
    setTimerRemainingMs(ms);
    setTimerTotalMs(ms);
  }, [timerMode, pomodoroCycle, settings.longBreakInterval, getModeDurationMs]);

  const finishEarlyAndLog = useCallback((): { logged: boolean; reason?: string; minutes?: number } => {
    if (!timerIsRunning && !timerIsPaused) {
      return { logged: false, reason: 'No active session.' };
    }
    const elapsedMs = timerTotalMs - timerRemainingMs;
    const elapsedMinutes = Math.round(elapsedMs / 60000);
    if (elapsedMinutes < 1) {
      return { logged: false, reason: 'Complete at least 1 minute to log this session.' };
    }

    setTimerIsRunning(false);
    setTimerIsPaused(false);
    targetEndTimeRef.current = null;

    if (timerMode === 'focus') {
      const currentTask = tasks.find((t) => t.id === timerLinkedTaskId);
      saveSession({
        startTime: sessionStartTimeRef.current || new Date(Date.now() - elapsedMs).toISOString(),
        endTime: new Date().toISOString(),
        durationMinutes: elapsedMinutes,
        subject: timerSubject,
        subjectId: currentTask?.subjectId || timerSubjectId || undefined,
        chapterId: currentTask?.chapterId || timerChapterId || undefined,
        taskId: timerLinkedTaskId || undefined,
        taskTitle: currentTask?.title || undefined,
        learningResourceType: timerLearningResource?.type,
        learningResourceId: timerLearningResource?.id,
        learningResourceTitle: timerLearningResource?.title,
        distractions: timerDistractions,
        notes: timerSessionNotes.trim() || undefined,
        completed: true,
        mode: 'focus',
      });
      if (settings.soundEnabled) playCompletionChime();
      setTimerCelebration({ show: true, duration: elapsedMinutes, mode: 'focus' });
    }

    sessionStartTimeRef.current = null;
    setTimerDistractions([]);
    setTimerSessionNotes('');
    const ms = getModeDurationMs(timerMode);
    setTimerRemainingMs(ms);
    setTimerTotalMs(ms);
    return { logged: true, minutes: elapsedMinutes };
  }, [
    timerIsRunning,
    timerIsPaused,
    timerTotalMs,
    timerRemainingMs,
    timerMode,
    tasks,
    timerLinkedTaskId,
    saveSession,
    timerSubject,
    timerSubjectId,
    timerChapterId,
    timerLearningResource,
    timerDistractions,
    timerSessionNotes,
    settings.soundEnabled,
    getModeDurationMs,
  ]);

  const recordDistraction = useCallback(
    (note?: string) => {
      if (settings.soundEnabled) playDistractionTone();
      const entry: Distraction = {
        id: `dist-${Date.now()}`,
        timestamp: new Date().toISOString(),
        note: note?.trim() || undefined,
      };
      setTimerDistractions((prev) => [...prev, entry]);
    },
    [settings.soundEnabled]
  );

  const clearTimerLearningResource = useCallback(() => {
    setTimerLearningResource(null);
  }, []);

  const startTimerForTask = useCallback(
    (task: Task, enterFocusMode = false) => {
      setSelectedTaskForTimer(task);
      setTimerLinkedTaskId(task.id);
      setTimerSubject(task.subject);
      setTimerSubjectId(task.subjectId || '');
      setTimerChapterId(task.chapterId || '');
      setTimerLearningResource(null);
      if (!timerIsRunning && !timerIsPaused && timerMode !== 'focus') {
        const ms = getModeDurationMs('focus');
        setTimerMode('focus');
        setTimerTotalMs(ms);
        setTimerRemainingMs(ms);
      }
      setActiveTab('timer');
      if (enterFocusMode) {
        setFocusModeOpen(true);
      }
    },
    [timerIsRunning, timerIsPaused, timerMode, getModeDurationMs]
  );

  const startTimerForSubject = useCallback(
    (subjectName: string, subjectId?: string, chapterId?: string) => {
      setSelectedTaskForTimer(null);
      setTimerLinkedTaskId('');
      setTimerSubject(subjectName);
      setTimerSubjectId(subjectId || '');
      setTimerChapterId(chapterId || '');
      setTimerLearningResource(null);
      if (!timerIsRunning && !timerIsPaused && timerMode !== 'focus') {
        const ms = getModeDurationMs('focus');
        setTimerMode('focus');
        setTimerTotalMs(ms);
        setTimerRemainingMs(ms);
      }
      setActiveTab('timer');
    },
    [timerIsRunning, timerIsPaused, timerMode, getModeDurationMs]
  );

  const startTimerForLearningItem = useCallback(
    (target: LearningFocusTarget, enterFocusMode = false) => {
      const matchedSubj = target.subjectId
        ? subjectRecords.find((s) => s.id === target.subjectId)
        : undefined;
      setSelectedTaskForTimer(null);
      setTimerLinkedTaskId('');
      setTimerSubject(matchedSubj?.name || subjects[0] || 'General Study');
      setTimerSubjectId(target.subjectId || '');
      setTimerChapterId(target.chapterId || '');
      setTimerLearningResource(target);
      if (!timerIsRunning && !timerIsPaused && timerMode !== 'focus') {
        const ms = getModeDurationMs('focus');
        setTimerMode('focus');
        setTimerTotalMs(ms);
        setTimerRemainingMs(ms);
      }
      setActiveTab('timer');
      if (enterFocusMode) {
        setFocusModeOpen(true);
      }
    },
    [subjectRecords, subjects, timerIsRunning, timerIsPaused, timerMode, getModeDurationMs]
  );

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const resetAllData = () => {
    resetAllStorageData();
    clearActiveTimerStorage();
    setTasks([]);
    setSessions([]);
    setDailyPlans([]);
    setSubjectRecords([]);
    setChapters([]);
    setTopics([]);
    setAssignments([]);
    setTimetable([]);
    setExams([]);
    setNotes([]);
    setFlashcardDecks([]);
    setFlashcards([]);
    setReviewEvents([]);
    setQuizzes([]);
    setQuizQuestions([]);
    setQuizAttempts([]);
    setStudyMaterials([]);
    setRecentLearning([]);
    setSelectedSubjectId(null);
    setSelectedChapterId(null);
    setSelectedExamId(null);
    setSelectedNoteId(null);
    setSelectedDeckId(null);
    setSelectedQuizId(null);
    setSelectedMaterialId(null);
    const defaultSet = { ...loadSettingsFromStorage(), onboarded: true };
    setSettings(defaultSet);
    setLegacySubjectNames(loadSubjectsFromStorage());
    setSelectedTaskForTimer(null);
  };

  const importBackup = (json: string) => {
    const res = validateAndImportBackup(json);
    if (res.success) {
      const importedTasks = loadTasksFromStorage();
      const importedSessions = loadSessionsFromStorage();
      const importedPlans = loadPlansFromStorage();
      const importedSubjects = loadSubjectRecordsFromStorage();
      const importedChapters = loadChaptersFromStorage();
      const importedTopics = loadTopicsFromStorage();
      const importedAssignments = loadAssignmentsFromStorage();
      const importedTimetable = loadTimetableFromStorage();
      const importedExams = loadExamsFromStorage();
      const importedNotes = loadNotesFromStorage();
      const importedDecks = loadFlashcardDecksFromStorage();
      const importedCards = loadFlashcardsFromStorage();
      const importedReviews = loadReviewEventsFromStorage();
      const importedQuizzes = loadQuizzesFromStorage();
      const importedQuizQuestions = loadQuizQuestionsFromStorage();
      const importedQuizAttempts = loadQuizAttemptsFromStorage();
      const importedMaterials = loadStudyMaterialsFromStorage();

      setTasks(importedTasks);
      setSessions(importedSessions);
      setDailyPlans(importedPlans);
      setSettings(loadSettingsFromStorage());
      setLegacySubjectNames(loadSubjectsFromStorage());
      setSubjectRecords(importedSubjects);
      setChapters(importedChapters);
      setTopics(importedTopics);
      setAssignments(importedAssignments);
      setTimetable(importedTimetable);
      setExams(importedExams);
      setNotes(importedNotes);
      setFlashcardDecks(importedDecks);
      setFlashcards(importedCards);
      setReviewEvents(importedReviews);
      setQuizzes(importedQuizzes);
      setQuizQuestions(importedQuizQuestions);
      setQuizAttempts(importedQuizAttempts);
      setStudyMaterials(importedMaterials);

      if (currentUser) {
        Promise.all(importedSubjects.map((sr) => syncSubjectToFirestore(currentUser.uid, sr)))
          .then(() => Promise.all(importedChapters.map((ch) => syncChapterToFirestore(currentUser.uid, ch))))
          .then(() => Promise.all(importedTopics.map((tp) => syncTopicToFirestore(currentUser.uid, tp))))
          .catch(console.error);
        importedAssignments.forEach((a) => syncAssignmentToFirestore(currentUser.uid, a));
        importedTimetable.forEach((tt) => syncTimetableToFirestore(currentUser.uid, tt));
        importedExams.forEach((ex) => syncExamToFirestore(currentUser.uid, ex));
        importedTasks.forEach((t) => syncTaskToFirestore(currentUser.uid, t));
        importedSessions.forEach((s) => syncSessionToFirestore(currentUser.uid, s));
        importedPlans.forEach((p) => syncDailyPlanToFirestore(currentUser.uid, p));
        importedNotes.forEach((n) => syncNoteToFirestore(currentUser.uid, n));
        Promise.all(importedDecks.map((d) => syncFlashcardDeckToFirestore(currentUser.uid, d)))
          .then(() => Promise.all(importedCards.map((c) => syncFlashcardToFirestore(currentUser.uid, c))))
          .catch(console.error);
        importedReviews.forEach((r) => syncReviewEventToFirestore(currentUser.uid, r));
        Promise.all(importedQuizzes.map((q) => syncQuizToFirestore(currentUser.uid, q)))
          .then(() => Promise.all(importedQuizQuestions.map((qq) => syncQuizQuestionToFirestore(currentUser.uid, qq))))
          .catch(console.error);
        importedQuizAttempts.forEach((att) => syncQuizAttemptToFirestore(currentUser.uid, att));
        importedMaterials.forEach((mat) => syncStudyMaterialToFirestore(currentUser.uid, mat));
        refreshQueueCount();
      }
    }
    return res;
  };

  const exportBackup = () => {
    return exportBackupData(
      tasks,
      sessions,
      dailyPlans,
      settings,
      subjects,
      {
        subjectRecords,
        chapters,
        topics,
        assignments,
        timetable,
        exams,
      },
      {
        notes,
        flashcardDecks,
        flashcards,
        reviewEvents,
        quizzes,
        quizQuestions,
        quizAttempts,
        studyMaterials,
      }
    );
  };

  const exportCSV = () => {
    return exportSessionsCSV(sessions, tasks);
  };

  const loadSampleData = () => {
    const demo = generateDemoData();
    handleSetSubjectRecords(demo.subjectRecords);
    handleSetChapters(demo.chapters);
    handleSetTopics(demo.topics);
    handleSetAssignments(demo.assignments);
    handleSetTimetable(demo.timetable);
    handleSetExams(demo.exams);
    handleSetTasks(demo.tasks);
    handleSetSessions(demo.sessions);
    handleSetDailyPlans(demo.plans);
    handleSetNotes(demo.notes);
    handleSetFlashcardDecks(demo.flashcardDecks);
    handleSetFlashcards(demo.flashcards);
    handleSetQuizzes(demo.quizzes);
    handleSetQuizQuestions(demo.quizQuestions);
    handleSetStudyMaterials(demo.studyMaterials);
    updateSettings({ onboarded: true });

    if (currentUser) {
      Promise.all(demo.subjectRecords.map((sr) => syncSubjectToFirestore(currentUser.uid, sr)))
        .then(() => Promise.all(demo.chapters.map((ch) => syncChapterToFirestore(currentUser.uid, ch))))
        .then(() => Promise.all(demo.topics.map((tp) => syncTopicToFirestore(currentUser.uid, tp))))
        .catch(console.error);
      demo.assignments.forEach((a) => syncAssignmentToFirestore(currentUser.uid, a));
      demo.timetable.forEach((tt) => syncTimetableToFirestore(currentUser.uid, tt));
      demo.exams.forEach((ex) => syncExamToFirestore(currentUser.uid, ex));
      demo.tasks.forEach((t) => syncTaskToFirestore(currentUser.uid, t));
      demo.sessions.forEach((s) => syncSessionToFirestore(currentUser.uid, s));
      demo.plans.forEach((p) => syncDailyPlanToFirestore(currentUser.uid, p));
      demo.notes.forEach((n) => syncNoteToFirestore(currentUser.uid, n));
      Promise.all(demo.flashcardDecks.map((d) => syncFlashcardDeckToFirestore(currentUser.uid, d)))
        .then(() => Promise.all(demo.flashcards.map((c) => syncFlashcardToFirestore(currentUser.uid, c))))
        .catch(console.error);
      Promise.all(demo.quizzes.map((q) => syncQuizToFirestore(currentUser.uid, q)))
        .then(() => Promise.all(demo.quizQuestions.map((qq) => syncQuizQuestionToFirestore(currentUser.uid, qq))))
        .catch(console.error);
      demo.studyMaterials.forEach((m) => syncStudyMaterialToFirestore(currentUser.uid, m));
      refreshQueueCount();
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        authLoading,
        guestMode,
        enterGuestMode,
        exitGuestMode,
        signInWithGoogle,
        signUpWithEmail,
        signInWithEmail,
        resetPassword,
        signOutUser,
        updateUserProfileInfo,
        removeUserAvatar,
        deleteUserAccount,
        authModalOpen,
        setAuthModalOpen,
        authModalTab,
        setAuthModalTab,
        isOnline,
        syncStatus,
        pendingSyncCount,
        lastSyncedAt,
        syncNow,
        tasks,
        sessions,
        dailyPlans,
        settings,
        subjects,
        subjectRecords,
        chapters,
        topics,
        assignments,
        timetable,
        exams,
        notes,
        flashcardDecks,
        flashcards,
        reviewEvents,
        quizzes,
        quizQuestions,
        quizAttempts,
        studyMaterials,
        recentLearning,
        activeTab,
        selectedSubjectId,
        setSelectedSubjectId,
        selectedChapterId,
        setSelectedChapterId,
        selectedExamId,
        setSelectedExamId,
        selectedNoteId,
        setSelectedNoteId,
        selectedDeckId,
        setSelectedDeckId,
        flashcardsInitialView,
        setFlashcardsInitialView,
        selectedQuizId,
        setSelectedQuizId,
        selectedMaterialId,
        setSelectedMaterialId,
        openSubjectDetail,
        openChapterDetail,
        openExamDetail,
        openNoteDetail,
        openDeckDetail,
        openDailyRevision,
        openQuizDetail,
        openMaterialDetail,
        selectedTaskForTimer,
        onboardingModalOpen,
        quickNewTaskModalOpen,
        quickNewSubjectModalOpen,
        quickNewAssignmentModalOpen,
        quickNewExamModalOpen,
        quickNewDeckModalOpen,
        quickNewQuizModalOpen,
        shortcutsModalOpen,
        globalSearchOpen,
        setQuickNewSubjectModalOpen,
        setQuickNewAssignmentModalOpen,
        setQuickNewExamModalOpen,
        setQuickNewDeckModalOpen,
        setQuickNewQuizModalOpen,
        timerMode,
        timerIsRunning,
        timerIsPaused,
        timerRemainingMs,
        timerTotalMs,
        timerSubject,
        timerSubjectId,
        timerChapterId,
        timerLinkedTaskId,
        timerLearningResource,
        timerDistractions,
        timerSessionNotes,
        pomodoroCycle,
        focusModeOpen,
        timerCelebration,
        setTimerSubject,
        setTimerLinkedTaskId,
        clearTimerLearningResource,
        setTimerSessionNotes,
        setFocusModeOpen,
        dismissTimerCelebration: () => setTimerCelebration({ show: false, duration: 0, mode: 'focus' }),
        startTimer,
        pauseTimer,
        resumeTimer,
        resetTimer,
        skipTimerPhase,
        switchTimerMode,
        finishEarlyAndLog,
        recordDistraction,
        addTask,
        updateTask,
        deleteTask,
        toggleTask,
        toggleSubtask,
        assignTaskToDate,
        saveSession,
        deleteSession,
        getPlanForDate,
        upsertDailyPlan,
        addPlannedActivity,
        updatePlannedActivity,
        togglePlannedActivity,
        deletePlannedActivity,
        updateDailyPlanMeta,
        updateSettings,
        addSubject,
        addSubjectRecord,
        updateSubjectRecord,
        deleteSubjectRecord,
        addChapter,
        updateChapter,
        deleteChapter,
        markChapterCompleted,
        addTopic,
        updateTopic,
        setTopicStatus,
        deleteTopic,
        addAssignment,
        updateAssignment,
        setAssignmentStatus,
        deleteAssignment,
        addTimetableEntry,
        updateTimetableEntry,
        deleteTimetableEntry,
        addExam,
        updateExam,
        deleteExam,
        createRevisionTaskForChapter,
        addNote,
        updateNote,
        duplicateNote,
        deleteNote,
        addFlashcardDeck,
        updateFlashcardDeck,
        duplicateFlashcardDeck,
        deleteFlashcardDeck,
        addFlashcard,
        updateFlashcard,
        duplicateFlashcard,
        deleteFlashcard,
        reorderFlashcards,
        rateFlashcard,
        addQuiz,
        updateQuiz,
        deleteQuiz,
        addQuizQuestion,
        updateQuizQuestion,
        deleteQuizQuestion,
        submitQuizAttempt,
        deleteQuizAttempt,
        addStudyMaterial,
        updateStudyMaterial,
        deleteStudyMaterial,
        recordRecentLearningAccess,
        setActiveTab,
        startTimerForTask,
        startTimerForSubject,
        startTimerForLearningItem,
        setSelectedTaskForTimer,
        toggleTheme,
        resetAllData,
        importBackup,
        exportBackup,
        exportCSV,
        loadSampleData,
        setOnboardingModalOpen,
        setQuickNewTaskModalOpen,
        setShortcutsModalOpen,
        setGlobalSearchOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
