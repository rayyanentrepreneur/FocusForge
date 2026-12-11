import {
  ActiveTimerSnapshot,
  Assignment,
  DailyPlan,
  ExamRecord,
  Flashcard,
  FlashcardDeck,
  FocusSession,
  NoteRecord,
  Quiz,
  QuizAttempt,
  QuizInProgressDraft,
  QuizQuestion,
  RecentLearningEntry,
  ReviewEvent,
  StudyMaterial,
  SubjectRecord,
  SyllabusChapter,
  SyllabusTopic,
  Task,
  TimetableEntry,
  UserSettings,
} from '../types';

export const STORAGE_KEYS = {
  TASKS: 'focusforge_tasks_v1',
  SESSIONS: 'focusforge_sessions_v1',
  SETTINGS: 'focusforge_settings_v1',
  SUBJECTS: 'focusforge_subjects_v1',
  SUBJECT_RECORDS: 'focusforge_subject_records_v1',
  CHAPTERS: 'focusforge_syllabus_chapters_v1',
  TOPICS: 'focusforge_syllabus_topics_v1',
  ASSIGNMENTS: 'focusforge_assignments_v1',
  TIMETABLE: 'focusforge_timetable_v1',
  EXAMS: 'focusforge_exams_v1',
  PLANS: 'focusforge_daily_plans_v1',
  ACTIVE_TIMER: 'focusforge_active_timer_v1',
  NOTES: 'focusforge_notes_v1',
  FLASHCARD_DECKS: 'focusforge_flashcard_decks_v1',
  FLASHCARDS: 'focusforge_flashcards_v1',
  REVIEW_EVENTS: 'focusforge_review_events_v1',
  QUIZZES: 'focusforge_quizzes_v1',
  QUIZ_QUESTIONS: 'focusforge_quiz_questions_v1',
  QUIZ_ATTEMPTS: 'focusforge_quiz_attempts_v1',
  QUIZ_DRAFTS: 'focusforge_quiz_drafts_v1',
  STUDY_MATERIALS: 'focusforge_study_materials_v1',
  RECENT_LEARNING: 'focusforge_recent_learning_v1',
} as const;

export const DEFAULT_SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Physics',
  'Literature',
  'Biology',
  'History',
  'General Study',
];

export const MONOCHROME_SHADES = [
  '#0A0A0A',
  '#262626',
  '#404040',
  '#525252',
  '#737373',
  '#8C8C8C',
  '#A3A3A3',
];

export function getSubjectColor(subject: string): string {
  const idx = DEFAULT_SUBJECTS.indexOf(subject);
  if (idx >= 0) return MONOCHROME_SHADES[idx % MONOCHROME_SHADES.length];
  let hash = 0;
  for (let i = 0; i < subject.length; i++) {
    hash = subject.charCodeAt(i) + ((hash << 5) - hash);
  }
  return MONOCHROME_SHADES[Math.abs(hash) % MONOCHROME_SHADES.length];
}

export const DEFAULT_SETTINGS: UserSettings = {
  studentName: 'Student',
  dailyGoalMinutes: 120,
  weeklyGoalMinutes: 600,
  focusDurationMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  soundEnabled: true,
  notificationsEnabled: false,
  autoStartBreak: false,
  autoStartFocus: false,
  theme: 'light',
  onboarded: false,
};

function loadArrayStorage<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveArrayStorage<T>(key: string, items: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    console.error(`Failed to save ${key}`, err);
  }
}

export const loadTasksFromStorage = (): Task[] => loadArrayStorage<Task>(STORAGE_KEYS.TASKS);
export const saveTasksToStorage = (tasks: Task[]): void => saveArrayStorage(STORAGE_KEYS.TASKS, tasks);

export const loadSessionsFromStorage = (): FocusSession[] =>
  loadArrayStorage<FocusSession>(STORAGE_KEYS.SESSIONS);
export const saveSessionsToStorage = (sessions: FocusSession[]): void =>
  saveArrayStorage(STORAGE_KEYS.SESSIONS, sessions);

export const loadPlansFromStorage = (): DailyPlan[] =>
  loadArrayStorage<DailyPlan>(STORAGE_KEYS.PLANS);
export const savePlansToStorage = (plans: DailyPlan[]): void =>
  saveArrayStorage(STORAGE_KEYS.PLANS, plans);

export function loadSettingsFromStorage(): UserSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettingsToStorage(settings: UserSettings): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings', err);
  }
}

export function loadSubjectsFromStorage(): string[] {
  if (typeof window === 'undefined') return DEFAULT_SUBJECTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUBJECTS);
    if (!raw) return DEFAULT_SUBJECTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SUBJECTS;
  } catch {
    return DEFAULT_SUBJECTS;
  }
}

export function saveSubjectsToStorage(subjects: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  } catch (err) {
    console.error('Failed to save subjects', err);
  }
}

export const loadSubjectRecordsFromStorage = (): SubjectRecord[] =>
  loadArrayStorage<SubjectRecord>(STORAGE_KEYS.SUBJECT_RECORDS);
export const saveSubjectRecordsToStorage = (records: SubjectRecord[]): void =>
  saveArrayStorage(STORAGE_KEYS.SUBJECT_RECORDS, records);

export const loadChaptersFromStorage = (): SyllabusChapter[] =>
  loadArrayStorage<SyllabusChapter>(STORAGE_KEYS.CHAPTERS);
export const saveChaptersToStorage = (chapters: SyllabusChapter[]): void =>
  saveArrayStorage(STORAGE_KEYS.CHAPTERS, chapters);

export const loadTopicsFromStorage = (): SyllabusTopic[] =>
  loadArrayStorage<SyllabusTopic>(STORAGE_KEYS.TOPICS);
export const saveTopicsToStorage = (topics: SyllabusTopic[]): void =>
  saveArrayStorage(STORAGE_KEYS.TOPICS, topics);

export const loadAssignmentsFromStorage = (): Assignment[] =>
  loadArrayStorage<Assignment>(STORAGE_KEYS.ASSIGNMENTS);
export const saveAssignmentsToStorage = (assignments: Assignment[]): void =>
  saveArrayStorage(STORAGE_KEYS.ASSIGNMENTS, assignments);

export const loadTimetableFromStorage = (): TimetableEntry[] =>
  loadArrayStorage<TimetableEntry>(STORAGE_KEYS.TIMETABLE);
export const saveTimetableToStorage = (entries: TimetableEntry[]): void =>
  saveArrayStorage(STORAGE_KEYS.TIMETABLE, entries);

export const loadExamsFromStorage = (): ExamRecord[] =>
  loadArrayStorage<ExamRecord>(STORAGE_KEYS.EXAMS);
export const saveExamsToStorage = (exams: ExamRecord[]): void =>
  saveArrayStorage(STORAGE_KEYS.EXAMS, exams);

// Release 2 Storage
export const loadNotesFromStorage = (): NoteRecord[] =>
  loadArrayStorage<NoteRecord>(STORAGE_KEYS.NOTES);
export const saveNotesToStorage = (notes: NoteRecord[]): void =>
  saveArrayStorage(STORAGE_KEYS.NOTES, notes);

export const loadFlashcardDecksFromStorage = (): FlashcardDeck[] =>
  loadArrayStorage<FlashcardDeck>(STORAGE_KEYS.FLASHCARD_DECKS);
export const saveFlashcardDecksToStorage = (decks: FlashcardDeck[]): void =>
  saveArrayStorage(STORAGE_KEYS.FLASHCARD_DECKS, decks);

export const loadFlashcardsFromStorage = (): Flashcard[] =>
  loadArrayStorage<Flashcard>(STORAGE_KEYS.FLASHCARDS);
export const saveFlashcardsToStorage = (cards: Flashcard[]): void =>
  saveArrayStorage(STORAGE_KEYS.FLASHCARDS, cards);

export const loadReviewEventsFromStorage = (): ReviewEvent[] =>
  loadArrayStorage<ReviewEvent>(STORAGE_KEYS.REVIEW_EVENTS);
export const saveReviewEventsToStorage = (events: ReviewEvent[]): void =>
  saveArrayStorage(STORAGE_KEYS.REVIEW_EVENTS, events);

export const loadQuizzesFromStorage = (): Quiz[] => loadArrayStorage<Quiz>(STORAGE_KEYS.QUIZZES);
export const saveQuizzesToStorage = (quizzes: Quiz[]): void =>
  saveArrayStorage(STORAGE_KEYS.QUIZZES, quizzes);

export const loadQuizQuestionsFromStorage = (): QuizQuestion[] =>
  loadArrayStorage<QuizQuestion>(STORAGE_KEYS.QUIZ_QUESTIONS);
export const saveQuizQuestionsToStorage = (questions: QuizQuestion[]): void =>
  saveArrayStorage(STORAGE_KEYS.QUIZ_QUESTIONS, questions);

export const loadQuizAttemptsFromStorage = (): QuizAttempt[] =>
  loadArrayStorage<QuizAttempt>(STORAGE_KEYS.QUIZ_ATTEMPTS);
export const saveQuizAttemptsToStorage = (attempts: QuizAttempt[]): void =>
  saveArrayStorage(STORAGE_KEYS.QUIZ_ATTEMPTS, attempts);

export function loadQuizDraftsFromStorage(): Record<string, QuizInProgressDraft> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.QUIZ_DRAFTS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveQuizDraftsToStorage(drafts: Record<string, QuizInProgressDraft>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.QUIZ_DRAFTS, JSON.stringify(drafts));
  } catch {
    // ignore
  }
}

export const loadStudyMaterialsFromStorage = (): StudyMaterial[] =>
  loadArrayStorage<StudyMaterial>(STORAGE_KEYS.STUDY_MATERIALS);
export const saveStudyMaterialsToStorage = (materials: StudyMaterial[]): void =>
  saveArrayStorage(STORAGE_KEYS.STUDY_MATERIALS, materials);

export const loadRecentLearningFromStorage = (): RecentLearningEntry[] =>
  loadArrayStorage<RecentLearningEntry>(STORAGE_KEYS.RECENT_LEARNING);
export const saveRecentLearningToStorage = (items: RecentLearningEntry[]): void =>
  saveArrayStorage(STORAGE_KEYS.RECENT_LEARNING, items.slice(0, 12));

export function loadActiveTimerFromStorage(): ActiveTimerSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACTIVE_TIMER);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveTimerSnapshot;
  } catch {
    return null;
  }
}

export function saveActiveTimerToStorage(snapshot: ActiveTimerSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TIMER, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function clearActiveTimerStorage(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_TIMER);
}

function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDemoData(): {
  tasks: Task[];
  sessions: FocusSession[];
  plans: DailyPlan[];
  subjectRecords: SubjectRecord[];
  chapters: SyllabusChapter[];
  topics: SyllabusTopic[];
  assignments: Assignment[];
  timetable: TimetableEntry[];
  exams: ExamRecord[];
  notes: NoteRecord[];
  flashcardDecks: FlashcardDeck[];
  flashcards: Flashcard[];
  quizzes: Quiz[];
  quizQuestions: QuizQuestion[];
  studyMaterials: StudyMaterial[];
} {
  const now = new Date();
  const nowIso = now.toISOString();
  const demoSessions: FocusSession[] = [];
  const demoSubjects = ['Mathematics', 'Computer Science', 'Physics', 'Literature'];
  const distractionNotes = [
    'Phone notification',
    'Social media urge',
    'Checked email',
    'Lost train of thought',
  ];

  const subjectRecords: SubjectRecord[] = [
    {
      id: 'subj-demo-math',
      name: 'Mathematics',
      code: 'MATH 201',
      teacherName: 'Dr. R. Patel',
      description: 'Discrete mathematics, proof techniques, and linear algebra.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'subj-demo-cs',
      name: 'Computer Science',
      code: 'CS 302',
      teacherName: 'Prof. S. Nair',
      description: 'Operating systems, process scheduling, and memory systems.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'subj-demo-phys',
      name: 'Physics',
      code: 'PHYS 105',
      teacherName: 'Dr. K. Iyer',
      description: 'Classical mechanics, thermodynamics, and waves.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const subjectIdMap: Record<string, string> = {
    Mathematics: 'subj-demo-math',
    'Computer Science': 'subj-demo-cs',
    Physics: 'subj-demo-phys',
  };

  const chapters: SyllabusChapter[] = [
    {
      id: 'chap-demo-1',
      subjectId: 'subj-demo-math',
      title: 'Logic & Mathematical Induction',
      chapterNumber: 1,
      notes: 'Focus on strong induction proofs.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'chap-demo-2',
      subjectId: 'subj-demo-math',
      title: 'Recurrence Relations & Counting',
      chapterNumber: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'chap-demo-3',
      subjectId: 'subj-demo-cs',
      title: 'Processes & CPU Scheduling',
      chapterNumber: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'chap-demo-4',
      subjectId: 'subj-demo-phys',
      title: 'Laws of Thermodynamics',
      chapterNumber: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const topics: SyllabusTopic[] = [
    {
      id: 'top-demo-1',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      title: 'Propositional Equivalences',
      status: 'completed',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'top-demo-2',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      title: 'Weak and Strong Induction',
      status: 'learning',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'top-demo-3',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-2',
      title: 'Linear Homogeneous Recurrences',
      status: 'not_started',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'top-demo-4',
      subjectId: 'subj-demo-cs',
      chapterId: 'chap-demo-3',
      title: 'Round Robin & Multilevel Queues',
      status: 'completed',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'top-demo-5',
      subjectId: 'subj-demo-phys',
      chapterId: 'chap-demo-4',
      title: 'Carnot Cycle & Entropy',
      status: 'completed',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const dayDate = new Date(now);
    dayDate.setDate(now.getDate() - daysAgo);
    const sessionsToday = daysAgo === 0 ? 2 : daysAgo % 2 === 0 ? 4 : 3;

    for (let s = 0; s < sessionsToday; s++) {
      const subject = demoSubjects[(daysAgo + s) % demoSubjects.length];
      const duration = 25;
      const sessionStart = new Date(dayDate);
      sessionStart.setHours(9 + s * 2, 15, 0, 0);
      const sessionEnd = new Date(sessionStart.getTime() + duration * 60000);

      const distractionCount = (s + daysAgo) % 3 === 0 ? 1 : 0;
      const distractions = [];
      for (let d = 0; d < distractionCount; d++) {
        distractions.push({
          id: `dist-${daysAgo}-${s}-${d}`,
          timestamp: new Date(sessionStart.getTime() + 10 * 60000).toISOString(),
          note: distractionNotes[(daysAgo + s + d) % distractionNotes.length],
        });
      }

      demoSessions.push({
        id: `demo-session-${daysAgo}-${s}`,
        startTime: sessionStart.toISOString(),
        endTime: sessionEnd.toISOString(),
        durationMinutes: duration,
        subject,
        subjectId: subjectIdMap[subject],
        taskTitle: `Study ${subject} Module ${s + 1}`,
        distractions,
        completed: true,
        mode: 'focus',
      });
    }
  }

  const todayKey = localDateKey(now);
  const tomorrowKey = localDateKey(new Date(now.getTime() + 86400000));
  const nextWeekKey = localDateKey(new Date(now.getTime() + 86400000 * 6));

  const assignments: Assignment[] = [
    {
      id: 'assign-demo-1',
      title: 'Discrete Mathematics Problem Set 3',
      description: 'Proofs by induction and recurrence relations.',
      subjectId: 'subj-demo-math',
      subjectName: 'Mathematics',
      chapterId: 'chap-demo-1',
      dueDate: todayKey,
      priority: 'high',
      status: 'in_progress',
      estimatedDuration: 50,
      linkedTaskId: 'task-demo-1',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'assign-demo-2',
      title: 'OS CPU Scheduler Lab Report',
      description: 'Compare FCFS and Round Robin turnaround metrics.',
      subjectId: 'subj-demo-cs',
      subjectName: 'Computer Science',
      chapterId: 'chap-demo-3',
      dueDate: localDateKey(new Date(now.getTime() + 86400000 * 3)),
      priority: 'medium',
      status: 'not_started',
      estimatedDuration: 45,
      linkedTaskId: 'task-demo-2',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const demoTasks: Task[] = [
    {
      id: 'task-demo-1',
      title: 'Discrete Mathematics Problem Set 3',
      description: 'Proofs by induction and recurrence relations.',
      subject: 'Mathematics',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      assignmentId: 'assign-demo-1',
      taskType: 'assignment',
      priority: 'high',
      estimatedDuration: 50,
      deadline: todayKey,
      plannedDate: todayKey,
      subtasks: [
        { id: 'sub-1', title: 'Complete problems 1–4', completed: true },
        { id: 'sub-2', title: 'Write induction proof for problem 5', completed: false },
      ],
      recurrence: 'none',
      completed: false,
      createdAt: new Date(now.getTime() - 86400000 * 2).toISOString(),
    },
    {
      id: 'task-demo-2',
      title: 'OS CPU Scheduler Lab Report',
      subject: 'Computer Science',
      subjectId: 'subj-demo-cs',
      chapterId: 'chap-demo-3',
      assignmentId: 'assign-demo-2',
      taskType: 'assignment',
      priority: 'medium',
      estimatedDuration: 45,
      deadline: localDateKey(new Date(now.getTime() + 86400000 * 3)),
      plannedDate: todayKey,
      completed: false,
      createdAt: new Date(now.getTime() - 86400000 * 3).toISOString(),
    },
    {
      id: 'task-demo-3',
      title: 'Read Thermodynamics Chapter 7 Summary',
      subject: 'Physics',
      subjectId: 'subj-demo-phys',
      chapterId: 'chap-demo-4',
      taskType: 'study',
      priority: 'low',
      estimatedDuration: 25,
      deadline: tomorrowKey,
      plannedDate: todayKey,
      completed: true,
      completedAt: new Date(now.getTime() - 3600000 * 2).toISOString(),
      createdAt: new Date(now.getTime() - 86400000 * 4).toISOString(),
    },
  ];

  const timetable: TimetableEntry[] = [
    {
      id: 'tt-demo-1',
      subjectId: 'subj-demo-math',
      subjectName: 'Mathematics',
      teacherName: 'Dr. R. Patel',
      location: 'Room 204',
      dayOfWeek: 'monday',
      startTime: '09:00',
      endTime: '10:15',
      recurring: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tt-demo-2',
      subjectId: 'subj-demo-cs',
      subjectName: 'Computer Science',
      teacherName: 'Prof. S. Nair',
      location: 'Lab B2',
      dayOfWeek: 'wednesday',
      startTime: '11:00',
      endTime: '12:30',
      recurring: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tt-demo-3',
      subjectId: 'subj-demo-phys',
      subjectName: 'Physics',
      teacherName: 'Dr. K. Iyer',
      location: 'Lecture Hall A',
      dayOfWeek: 'friday',
      startTime: '14:00',
      endTime: '15:15',
      recurring: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const exams: ExamRecord[] = [
    {
      id: 'exam-demo-1',
      title: 'Discrete Mathematics Midterm',
      subjectId: 'subj-demo-math',
      subjectName: 'Mathematics',
      examDate: nextWeekKey,
      startTime: '09:30',
      maxMarks: 100,
      location: 'Main Examination Hall',
      chapterIds: ['chap-demo-1', 'chap-demo-2'],
      notes: 'Bring non-programmable calculator.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const notes: NoteRecord[] = [
    {
      id: 'note-demo-1',
      title: 'Strong Induction Proof Template',
      contentHtml:
        '<h2>Base Cases &amp; Inductive Hypothesis</h2><p>Always verify whether the recurrence requires <strong>k base cases</strong> before assuming P(m) holds for all m &lt;= n.</p><ul><li>State predicate P(n) explicitly</li><li>Prove P(1) and P(2) if step size is 2</li><li>Apply hypothesis inside inductive step</li></ul>',
      plainText:
        'Base Cases & Inductive Hypothesis\nAlways verify whether the recurrence requires k base cases before assuming P(m) holds for all m <= n.\nState predicate P(n) explicitly\nProve P(1) and P(2) if step size is 2\nApply hypothesis inside inductive step',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      topicId: 'top-demo-2',
      tags: ['proofs', 'midterm'],
      pinned: true,
      favorite: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'note-demo-2',
      title: 'CPU Scheduling Comparison Notes',
      contentHtml:
        '<h2>Scheduling Algorithms</h2><p>Compare turnaround time and waiting time across <strong>FCFS</strong>, <strong>SJF</strong>, and <strong>Round Robin</strong>.</p><pre><code>Turnaround Time = Completion Time - Arrival Time</code></pre>',
      plainText:
        'Scheduling Algorithms\nCompare turnaround time and waiting time across FCFS, SJF, and Round Robin.\nTurnaround Time = Completion Time - Arrival Time',
      subjectId: 'subj-demo-cs',
      chapterId: 'chap-demo-3',
      tags: ['os', 'scheduling'],
      pinned: false,
      favorite: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const flashcardDecks: FlashcardDeck[] = [
    {
      id: 'deck-demo-1',
      title: 'Propositional Logic Laws',
      description: 'Core logical equivalences and De Morgan rules.',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      tags: ['logic', 'discrete-math'],
      cardCount: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const flashcards: Flashcard[] = [
    {
      id: 'card-demo-1',
      deckId: 'deck-demo-1',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      front: 'State De Morgan’s Law for ¬(p ∧ q).',
      back: '¬p ∨ ¬q',
      explanation: 'Negating a conjunction turns it into the disjunction of negations.',
      difficulty: 'easy',
      orderIndex: 0,
      reviewCount: 0,
      repetitionState: 'new',
      intervalDays: 0,
      easeFactor: 2.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'card-demo-2',
      deckId: 'deck-demo-1',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      front: 'Rewrite the implication p → q using disjunction.',
      back: '¬p ∨ q',
      explanation: 'An implication is false only when p is true and q is false.',
      difficulty: 'medium',
      orderIndex: 1,
      reviewCount: 0,
      repetitionState: 'new',
      intervalDays: 0,
      easeFactor: 2.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'card-demo-3',
      deckId: 'deck-demo-1',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      front: 'What is the contrapositive of p → q?',
      back: '¬q → ¬p',
      explanation: 'A conditional statement is always logically equivalent to its contrapositive.',
      difficulty: 'medium',
      orderIndex: 2,
      reviewCount: 0,
      repetitionState: 'new',
      intervalDays: 0,
      easeFactor: 2.5,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const quizzes: Quiz[] = [
    {
      id: 'quiz-demo-1',
      title: 'OS CPU Scheduling Check',
      description: 'Quick diagnostic check on process states and scheduling metrics.',
      subjectId: 'subj-demo-cs',
      chapterId: 'chap-demo-3',
      timeLimitMinutes: 10,
      passingPercentage: 60,
      questionCount: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const quizQuestions: QuizQuestion[] = [
    {
      id: 'qq-demo-1',
      quizId: 'quiz-demo-1',
      type: 'multiple_choice',
      prompt: 'Which scheduling algorithm is non-preemptive?',
      options: ['Round Robin', 'First-Come, First-Served (FCFS)', 'Shortest Remaining Time First', 'Multilevel Feedback Queue'],
      correctAnswer: 'First-Come, First-Served (FCFS)',
      explanation: 'FCFS executes each process until completion or I/O blocking without time-slice preemption.',
      marks: 2,
      difficulty: 'easy',
      orderIndex: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'qq-demo-2',
      quizId: 'quiz-demo-1',
      type: 'true_false',
      prompt: 'Turnaround time equals Completion Time minus Arrival Time.',
      options: ['True', 'False'],
      correctAnswer: 'True',
      explanation: 'Turnaround time measures the total time from submission to completion.',
      marks: 1,
      difficulty: 'easy',
      orderIndex: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const studyMaterials: StudyMaterial[] = [
    {
      id: 'mat-demo-1',
      title: 'MIT OpenCourseWare — Discrete Math Reference',
      description: 'Mathematics for Computer Science open textbook notes.',
      type: 'link',
      subjectId: 'subj-demo-math',
      chapterId: 'chap-demo-1',
      url: 'https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/',
      pinned: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const demoPlans: DailyPlan[] = [
    {
      id: todayKey,
      date: todayKey,
      goalMinutes: 120,
      notes: 'Focus on Discrete Math and OS chapters before evening.',
      activities: [
        {
          id: 'act-1',
          title: 'Discrete Math Problem Set',
          subject: 'Mathematics',
          subjectId: 'subj-demo-math',
          startTime: '09:00',
          durationMinutes: 50,
          taskId: 'task-demo-1',
          completed: false,
        },
        {
          id: 'act-2',
          title: 'OS Scheduling Review',
          subject: 'Computer Science',
          subjectId: 'subj-demo-cs',
          startTime: '14:00',
          durationMinutes: 45,
          taskId: 'task-demo-2',
          completed: false,
        },
      ],
      updatedAt: nowIso,
    },
  ];

  return {
    tasks: demoTasks,
    sessions: demoSessions,
    plans: demoPlans,
    subjectRecords,
    chapters,
    topics,
    assignments,
    timetable,
    exams,
    notes,
    flashcardDecks,
    flashcards,
    quizzes,
    quizQuestions,
    studyMaterials,
  };
}

export function exportBackupData(
  tasks: Task[],
  sessions: FocusSession[],
  plans: DailyPlan[],
  settings: UserSettings,
  subjects: string[],
  academic?: {
    subjectRecords: SubjectRecord[];
    chapters: SyllabusChapter[];
    topics: SyllabusTopic[];
    assignments: Assignment[];
    timetable: TimetableEntry[];
    exams: ExamRecord[];
  },
  learning?: {
    notes: NoteRecord[];
    flashcardDecks: FlashcardDeck[];
    flashcards: Flashcard[];
    reviewEvents: ReviewEvent[];
    quizzes: Quiz[];
    quizQuestions: QuizQuestion[];
    quizAttempts: QuizAttempt[];
    studyMaterials: StudyMaterial[];
  }
): string {
  return JSON.stringify(
    {
      version: 4,
      exportedAt: new Date().toISOString(),
      tasks,
      sessions,
      plans,
      settings,
      subjects,
      ...academic,
      ...learning,
    },
    null,
    2
  );
}

export function exportSessionsCSV(sessions: FocusSession[], tasks: Task[]): string {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const sessionHeader = [
    'RecordType',
    'ID',
    'Date',
    'StartTime',
    'DurationMinutes',
    'Category',
    'Title',
    'Status',
    'Distractions',
    'Notes',
  ].join(',');

  const sessionRows = sessions.map((s) =>
    [
      'Session',
      s.id,
      s.startTime.split('T')[0],
      s.startTime,
      s.durationMinutes,
      s.subject,
      s.learningResourceTitle || s.taskTitle || 'Focus Session',
      s.completed ? 'Completed' : 'Incomplete',
      s.distractions?.length || 0,
      s.notes || '',
    ]
      .map(esc)
      .join(',')
  );

  const taskRows = tasks.map((t) =>
    [
      t.taskType === 'assignment' ? 'AssignmentTask' : 'Task',
      t.id,
      t.plannedDate || t.deadline || t.createdAt.split('T')[0],
      t.createdAt,
      t.estimatedDuration,
      t.subject,
      t.title,
      t.completed ? 'Completed' : 'Pending',
      0,
      t.description || '',
    ]
      .map(esc)
      .join(',')
  );

  return [sessionHeader, ...sessionRows, ...taskRows].join('\n');
}

export function validateAndImportBackup(jsonString: string): {
  success: boolean;
  error?: string;
  data?: {
    tasks: Task[];
    sessions: FocusSession[];
    plans?: DailyPlan[];
    settings?: UserSettings;
    subjects?: string[];
    subjectRecords?: SubjectRecord[];
    chapters?: SyllabusChapter[];
    topics?: SyllabusTopic[];
    assignments?: Assignment[];
    timetable?: TimetableEntry[];
    exams?: ExamRecord[];
    notes?: NoteRecord[];
    flashcardDecks?: FlashcardDeck[];
    flashcards?: Flashcard[];
    reviewEvents?: ReviewEvent[];
    quizzes?: Quiz[];
    quizQuestions?: QuizQuestion[];
    quizAttempts?: QuizAttempt[];
    studyMaterials?: StudyMaterial[];
  };
} {
  try {
    const data = JSON.parse(jsonString);
    if (!data || typeof data !== 'object') {
      return { success: false, error: 'Invalid JSON file format.' };
    }
    if (!Array.isArray(data.tasks) || !Array.isArray(data.sessions)) {
      return { success: false, error: 'Backup missing required tasks or sessions arrays.' };
    }

    saveTasksToStorage(data.tasks);
    saveSessionsToStorage(data.sessions);
    if (Array.isArray(data.plans)) savePlansToStorage(data.plans);
    if (data.settings && typeof data.settings === 'object') {
      saveSettingsToStorage({ ...DEFAULT_SETTINGS, ...data.settings });
    }
    if (Array.isArray(data.subjects) && data.subjects.length > 0) {
      saveSubjectsToStorage(data.subjects);
    }
    if (Array.isArray(data.subjectRecords)) saveSubjectRecordsToStorage(data.subjectRecords);
    if (Array.isArray(data.chapters)) saveChaptersToStorage(data.chapters);
    if (Array.isArray(data.topics)) saveTopicsToStorage(data.topics);
    if (Array.isArray(data.assignments)) saveAssignmentsToStorage(data.assignments);
    if (Array.isArray(data.timetable)) saveTimetableToStorage(data.timetable);
    if (Array.isArray(data.exams)) saveExamsToStorage(data.exams);
    if (Array.isArray(data.notes)) saveNotesToStorage(data.notes);
    if (Array.isArray(data.flashcardDecks)) saveFlashcardDecksToStorage(data.flashcardDecks);
    if (Array.isArray(data.flashcards)) saveFlashcardsToStorage(data.flashcards);
    if (Array.isArray(data.reviewEvents)) saveReviewEventsToStorage(data.reviewEvents);
    if (Array.isArray(data.quizzes)) saveQuizzesToStorage(data.quizzes);
    if (Array.isArray(data.quizQuestions)) saveQuizQuestionsToStorage(data.quizQuestions);
    if (Array.isArray(data.quizAttempts)) saveQuizAttemptsToStorage(data.quizAttempts);
    if (Array.isArray(data.studyMaterials)) saveStudyMaterialsToStorage(data.studyMaterials);

    return {
      success: true,
      data: {
        tasks: data.tasks,
        sessions: data.sessions,
        plans: Array.isArray(data.plans) ? data.plans : undefined,
        settings: data.settings ? { ...DEFAULT_SETTINGS, ...data.settings } : undefined,
        subjects: Array.isArray(data.subjects) ? data.subjects : undefined,
        subjectRecords: Array.isArray(data.subjectRecords) ? data.subjectRecords : undefined,
        chapters: Array.isArray(data.chapters) ? data.chapters : undefined,
        topics: Array.isArray(data.topics) ? data.topics : undefined,
        assignments: Array.isArray(data.assignments) ? data.assignments : undefined,
        timetable: Array.isArray(data.timetable) ? data.timetable : undefined,
        exams: Array.isArray(data.exams) ? data.exams : undefined,
        notes: Array.isArray(data.notes) ? data.notes : undefined,
        flashcardDecks: Array.isArray(data.flashcardDecks) ? data.flashcardDecks : undefined,
        flashcards: Array.isArray(data.flashcards) ? data.flashcards : undefined,
        reviewEvents: Array.isArray(data.reviewEvents) ? data.reviewEvents : undefined,
        quizzes: Array.isArray(data.quizzes) ? data.quizzes : undefined,
        quizQuestions: Array.isArray(data.quizQuestions) ? data.quizQuestions : undefined,
        quizAttempts: Array.isArray(data.quizAttempts) ? data.quizAttempts : undefined,
        studyMaterials: Array.isArray(data.studyMaterials) ? data.studyMaterials : undefined,
      },
    };
  } catch {
    return { success: false, error: 'Failed to parse JSON file.' };
  }
}

export function resetAllStorageData(): void {
  if (typeof window === 'undefined') return;
  Object.values(STORAGE_KEYS).forEach((k) => {
    localStorage.removeItem(k);
  });
}
