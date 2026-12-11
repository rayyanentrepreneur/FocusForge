import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit2,
  Flag,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import {
  FlashcardDifficulty,
  QuestionType,
  Quiz,
  QuizAttempt,
  QuizInProgressDraft,
  QuizQuestion,
} from '../../types';
import { calculateQuizAnalytics, scoreQuizAnswers } from '../../utils/learning';
import { loadQuizDraftsFromStorage, saveQuizDraftsToStorage } from '../../utils/storage';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface ActiveTestState {
  quiz: Quiz;
  questions: QuizQuestion[];
  startedAt: string;
  currentIndex: number;
  answers: Record<string, string>;
  markedForReview: string[];
  remainingSeconds?: number;
}

interface SelfCheckState {
  quiz: Quiz;
  questions: QuizQuestion[];
  startedAt: string;
  answers: Record<string, string>;
  markedForReview: string[];
  timeTakenSeconds: number;
  pendingShortQuestions: QuizQuestion[];
  decisions: Record<string, boolean>;
}

export const QuizzesView: React.FC = () => {
  const {
    quizzes,
    quizQuestions,
    quizAttempts,
    subjectRecords,
    chapters,
    topics,
    selectedQuizId,
    setSelectedQuizId,
    addQuiz,
    updateQuiz,
    deleteQuiz,
    addQuizQuestion,
    updateQuizQuestion,
    deleteQuizQuestion,
    submitQuizAttempt,
    deleteQuizAttempt,
    recordRecentLearningAccess,
    openChapterDetail,
    startTimerForLearningItem,
    quickNewQuizModalOpen,
    setQuickNewQuizModalOpen,
  } = useApp();
  const { showToast } = useToast();

  const [mainTab, setMainTab] = useState<'library' | 'analytics'>('library');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubjectId, setFilterSubjectId] = useState('');
  const [filterChapterId, setFilterChapterId] = useState('');

  // Quiz Modal State
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDesc, setQuizDesc] = useState('');
  const [quizSubjectId, setQuizSubjectId] = useState('');
  const [quizChapterId, setQuizChapterId] = useState('');
  const [quizTopicId, setQuizTopicId] = useState('');
  const [quizTimeLimit, setQuizTimeLimit] = useState('');
  const [quizPassingPct, setQuizPassingPct] = useState('60');
  const [quizError, setQuizError] = useState('');
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState<Quiz | null>(null);
  const [confirmDeleteAttempt, setConfirmDeleteAttempt] = useState<QuizAttempt | null>(null);

  // Question Modal State
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
  const [qType, setQType] = useState<QuestionType>('multiple_choice');
  const [qPrompt, setQPrompt] = useState('');
  const [qOptions, setQOptions] = useState<string[]>(['', '', '', '']);
  const [qCorrectAnswer, setQCorrectAnswer] = useState('');
  const [qExplanation, setQExplanation] = useState('');
  const [qMarks, setQMarks] = useState('1');
  const [qDifficulty, setQDifficulty] = useState<FlashcardDifficulty>('medium');
  const [qError, setQError] = useState('');
  const [confirmDeleteQuestion, setConfirmDeleteQuestion] = useState<QuizQuestion | null>(null);

  // Runner, Self-Check, and Result Review States
  const [draftsMap, setDraftsMap] = useState<Record<string, QuizInProgressDraft>>(() =>
    loadQuizDraftsFromStorage()
  );
  const [activeTest, setActiveTest] = useState<ActiveTestState | null>(null);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [selfCheckState, setSelfCheckState] = useState<SelfCheckState | null>(null);
  const [reviewingAttempt, setReviewingAttempt] = useState<QuizAttempt | null>(null);

  const submitLockRef = useRef(false);

  // Escape key handling for Quiz / Question / Submit modals
  useEffect(() => {
    if (!quizModalOpen && !qModalOpen && !submitConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (submitConfirmOpen) setSubmitConfirmOpen(false);
        else if (qModalOpen) setQModalOpen(false);
        else if (quizModalOpen) setQuizModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quizModalOpen, qModalOpen, submitConfirmOpen]);

  const subjectMap = useMemo(() => new Map(subjectRecords.map((s) => [s.id, s])), [subjectRecords]);
  const chapterMap = useMemo(() => new Map(chapters.map((c) => [c.id, c])), [chapters]);

  const analytics = useMemo(
    () => calculateQuizAnalytics(quizAttempts, quizzes, chapters),
    [quizAttempts, quizzes, chapters]
  );

  const filterChapters = useMemo(
    () =>
      chapters
        .filter((c) => !filterSubjectId || c.subjectId === filterSubjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, filterSubjectId]
  );

  const quizFormChapters = useMemo(
    () =>
      chapters
        .filter((c) => !quizSubjectId || c.subjectId === quizSubjectId)
        .sort((a, b) => (a.chapterNumber ?? 999) - (b.chapterNumber ?? 999)),
    [chapters, quizSubjectId]
  );

  const quizFormTopics = useMemo(
    () => topics.filter((t) => quizChapterId && t.chapterId === quizChapterId),
    [topics, quizChapterId]
  );

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return quizzes.filter((item) => {
      if (filterSubjectId && item.subjectId !== filterSubjectId) return false;
      if (filterChapterId && item.chapterId !== filterChapterId) return false;
      if (q) {
        const hay = `${item.title} ${item.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [quizzes, filterSubjectId, filterChapterId, searchQuery]);

  const activeQuiz = useMemo(
    () => (selectedQuizId ? quizzes.find((q) => q.id === selectedQuizId) || null : null),
    [selectedQuizId, quizzes]
  );

  const activeQuizQuestions = useMemo(() => {
    if (!activeQuiz) return [];
    return quizQuestions
      .filter((qq) => qq.quizId === activeQuiz.id)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [activeQuiz, quizQuestions]);

  // Draft Persistence Helper
  const updateDraftForQuiz = useCallback(
    (quizId: string, draft: QuizInProgressDraft | null) => {
      setDraftsMap((prev) => {
        const next = { ...prev };
        if (draft) {
          next[quizId] = draft;
        } else {
          delete next[quizId];
        }
        saveQuizDraftsToStorage(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    if (!activeTest) return;
    updateDraftForQuiz(activeTest.quiz.id, {
      quizId: activeTest.quiz.id,
      startedAt: activeTest.startedAt,
      currentIndex: activeTest.currentIndex,
      answers: activeTest.answers,
      markedForReview: activeTest.markedForReview,
      remainingSeconds: activeTest.remainingSeconds,
      savedAt: Date.now(),
    });
  }, [activeTest, updateDraftForQuiz]);

  const finalizeAttempt = useCallback(
    (
      quiz: Quiz,
      questions: QuizQuestion[],
      startedAt: string,
      rawAnswers: Record<string, string>,
      markedList: string[],
      timeTakenSeconds: number,
      shortDecisions: Record<string, boolean>
    ) => {
      if (submitLockRef.current) return;
      submitLockRef.current = true;

      const scored = scoreQuizAnswers(questions, rawAnswers, shortDecisions);
      const markedSet = new Set(markedList);
      const finalAnswers = scored.answers.map((a) => ({
        ...a,
        markedForReview: markedSet.has(a.questionId),
      }));

      const attempt = submitQuizAttempt({
        quizId: quiz.id,
        quizTitle: quiz.title,
        subjectId: quiz.subjectId,
        chapterId: quiz.chapterId,
        topicId: quiz.topicId,
        answers: finalAnswers,
        totalMarks: scored.totalMarks,
        obtainedMarks: scored.obtainedMarks,
        percentage: scored.percentage,
        passed: scored.percentage >= (quiz.passingPercentage ?? 60),
        correctCount: scored.correctCount,
        incorrectCount: scored.incorrectCount,
        unansweredCount: scored.unansweredCount,
        timeTakenSeconds: Math.max(1, timeTakenSeconds),
        startedAt,
        completedAt: new Date().toISOString(),
      });

      updateDraftForQuiz(quiz.id, null);
      setActiveTest(null);
      setSelfCheckState(null);
      setSubmitConfirmOpen(false);
      setReviewingAttempt(attempt);
      showToast({
        title: `Quiz submitted — ${scored.percentage}%`,
        variant: 'success',
      });
      setTimeout(() => {
        submitLockRef.current = false;
      }, 200);
    },
    [submitQuizAttempt, updateDraftForQuiz, showToast]
  );

  const triggerQuizSubmit = useCallback(
    (testState: ActiveTestState) => {
      if (submitLockRef.current) return;
      const elapsedSec = Math.max(
        1,
        Math.round((Date.now() - new Date(testState.startedAt).getTime()) / 1000)
      );

      const initialScored = scoreQuizAnswers(testState.questions, testState.answers);
      const needsCheckIds = new Set(
        initialScored.answers.filter((a) => a.needsSelfCheck).map((a) => a.questionId)
      );
      const pendingShortQuestions = testState.questions.filter((q) => needsCheckIds.has(q.id));

      if (pendingShortQuestions.length > 0) {
        const defaultDecisions: Record<string, boolean> = {};
        pendingShortQuestions.forEach((q) => {
          const userAns = (testState.answers[q.id] || '').trim().toLowerCase();
          defaultDecisions[q.id] = userAns === q.correctAnswer.trim().toLowerCase();
        });
        setSubmitConfirmOpen(false);
        setActiveTest(null);
        setSelfCheckState({
          quiz: testState.quiz,
          questions: testState.questions,
          startedAt: testState.startedAt,
          answers: testState.answers,
          markedForReview: testState.markedForReview,
          timeTakenSeconds: elapsedSec,
          pendingShortQuestions,
          decisions: defaultDecisions,
        });
        return;
      }

      finalizeAttempt(
        testState.quiz,
        testState.questions,
        testState.startedAt,
        testState.answers,
        testState.markedForReview,
        elapsedSec,
        {}
      );
    },
    [finalizeAttempt]
  );

  // Countdown Timer Effect for Timed Quizzes
  useEffect(() => {
    if (!activeTest || activeTest.remainingSeconds === undefined) return;
    if (activeTest.remainingSeconds <= 0) {
      triggerQuizSubmit(activeTest);
      return;
    }
    const id = setInterval(() => {
      setActiveTest((prev) => {
        if (!prev || prev.remainingSeconds === undefined) return prev;
        const nextSec = Math.max(0, prev.remainingSeconds - 1);
        return { ...prev, remainingSeconds: nextSec };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activeTest, triggerQuizSubmit]);

  const startTestRunner = (quiz: Quiz, resumeDraft = false) => {
    const qs = quizQuestions
      .filter((qq) => qq.quizId === quiz.id)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
    if (qs.length === 0) return;

    const existingDraft = resumeDraft ? draftsMap[quiz.id] : undefined;
    recordRecentLearningAccess({
      resourceType: 'quiz',
      resourceId: quiz.id,
      title: quiz.title,
      subjectId: quiz.subjectId,
    });
    setReviewingAttempt(null);
    setSelfCheckState(null);
    setActiveTest({
      quiz,
      questions: qs,
      startedAt: existingDraft?.startedAt || new Date().toISOString(),
      currentIndex: Math.min(existingDraft?.currentIndex || 0, qs.length - 1),
      answers: existingDraft?.answers || {},
      markedForReview: existingDraft?.markedForReview || [],
      remainingSeconds:
        existingDraft?.remainingSeconds !== undefined
          ? existingDraft.remainingSeconds
          : quiz.timeLimitMinutes
          ? quiz.timeLimitMinutes * 60
          : undefined,
    });
  };

  // Quiz Modal Handlers
  const openCreateQuizModal = useCallback(() => {
    setEditingQuiz(null);
    setQuizTitle('');
    setQuizDesc('');
    setQuizSubjectId(filterSubjectId || '');
    setQuizChapterId(filterChapterId || '');
    setQuizTopicId('');
    setQuizTimeLimit('');
    setQuizPassingPct('60');
    setQuizError('');
    setQuizModalOpen(true);
  }, [filterSubjectId, filterChapterId]);

  // Open create quiz modal when triggered from Header Quick Actions
  useEffect(() => {
    if (quickNewQuizModalOpen) {
      setActiveTest(null);
      setSelfCheckState(null);
      setReviewingAttempt(null);
      setSelectedQuizId(null);
      setMainTab('library');
      openCreateQuizModal();
      setQuickNewQuizModalOpen(false);
    }
  }, [quickNewQuizModalOpen, setQuickNewQuizModalOpen, setSelectedQuizId, openCreateQuizModal]);

  const openEditQuizModal = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setQuizTitle(quiz.title);
    setQuizDesc(quiz.description || '');
    setQuizSubjectId(quiz.subjectId || '');
    setQuizChapterId(quiz.chapterId || '');
    setQuizTopicId(quiz.topicId || '');
    setQuizTimeLimit(quiz.timeLimitMinutes ? String(quiz.timeLimitMinutes) : '');
    setQuizPassingPct(String(quiz.passingPercentage ?? 60));
    setQuizError('');
    setQuizModalOpen(true);
  };

  const handleSaveQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTitle.trim()) {
      setQuizError('Enter a quiz title.');
      return;
    }

    let limitNum: number | undefined;
    if (quizTimeLimit.trim()) {
      const parsedLimit = Number(quizTimeLimit);
      if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 300) {
        setQuizError('Time limit must be between 1 and 300 minutes.');
        return;
      }
      limitNum = Math.round(parsedLimit);
    }

    const parsedPass = Number(quizPassingPct);
    if (
      quizPassingPct.trim() === '' ||
      !Number.isFinite(parsedPass) ||
      parsedPass < 0 ||
      parsedPass > 100
    ) {
      setQuizError('Passing percentage must be between 0 and 100.');
      return;
    }
    const passNum = Math.round(parsedPass);

    if (editingQuiz) {
      updateQuiz({
        ...editingQuiz,
        title: quizTitle.trim(),
        description: quizDesc.trim() || undefined,
        subjectId: quizSubjectId || undefined,
        chapterId: quizChapterId || undefined,
        topicId: quizTopicId || undefined,
        timeLimitMinutes: limitNum,
        passingPercentage: passNum,
      });
      showToast({ title: 'Quiz updated', variant: 'success' });
    } else {
      const created = addQuiz({
        title: quizTitle.trim(),
        description: quizDesc.trim() || undefined,
        subjectId: quizSubjectId || undefined,
        chapterId: quizChapterId || undefined,
        topicId: quizTopicId || undefined,
        timeLimitMinutes: limitNum,
        passingPercentage: passNum,
      });
      setSelectedQuizId(created.id);
      showToast({ title: 'Quiz created', variant: 'success' });
    }
    setQuizModalOpen(false);
  };

  // Question Modal Handlers
  const openCreateQuestionModal = () => {
    setEditingQuestion(null);
    setQType('multiple_choice');
    setQPrompt('');
    setQOptions(['', '', '', '']);
    setQCorrectAnswer('');
    setQExplanation('');
    setQMarks('1');
    setQDifficulty('medium');
    setQError('');
    setQModalOpen(true);
  };

  const openEditQuestionModal = (qq: QuizQuestion) => {
    setEditingQuestion(qq);
    setQType(qq.type);
    setQPrompt(qq.prompt);
    const padded = [...(qq.options || [])];
    while (padded.length < 4) padded.push('');
    setQOptions(qq.type === 'multiple_choice' ? padded : ['', '', '', '']);
    setQCorrectAnswer(qq.correctAnswer);
    setQExplanation(qq.explanation || '');
    setQMarks(String(qq.marks || 1));
    setQDifficulty(qq.difficulty || 'medium');
    setQError('');
    setQModalOpen(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuiz) return;
    if (!qPrompt.trim()) {
      setQError('Question prompt is required.');
      return;
    }

    const parsedMarks = Number(qMarks);
    if (!Number.isFinite(parsedMarks) || parsedMarks < 1 || parsedMarks > 100) {
      setQError('Marks must be between 1 and 100.');
      return;
    }

    let finalCorrect = qCorrectAnswer.trim();
    let finalOptions: string[] = [];

    if (qType === 'multiple_choice') {
      finalOptions = qOptions.map((o) => o.trim()).filter(Boolean);
      if (finalOptions.length < 2) {
        setQError('Provide at least two options for multiple choice.');
        return;
      }
      if (!finalCorrect || !finalOptions.includes(finalCorrect)) {
        setQError('Select one of the entered options as the correct answer.');
        return;
      }
    } else if (qType === 'true_false') {
      finalOptions = ['True', 'False'];
      if (finalCorrect !== 'True' && finalCorrect !== 'False') {
        finalCorrect = 'True';
      }
    } else {
      if (!finalCorrect) {
        setQError('Enter a reference answer for short-answer evaluation.');
        return;
      }
    }

    if (editingQuestion) {
      updateQuizQuestion({
        ...editingQuestion,
        type: qType,
        prompt: qPrompt.trim(),
        options: finalOptions,
        correctAnswer: finalCorrect,
        explanation: qExplanation.trim() || undefined,
        marks: Math.round(parsedMarks),
        difficulty: qDifficulty,
      });
      showToast({ title: 'Question updated', variant: 'success' });
    } else {
      addQuizQuestion({
        quizId: activeQuiz.id,
        type: qType,
        prompt: qPrompt.trim(),
        options: finalOptions,
        correctAnswer: finalCorrect,
        explanation: qExplanation.trim() || undefined,
        marks: Math.round(parsedMarks),
        difficulty: qDifficulty,
      });
      showToast({ title: 'Question added', variant: 'success' });
    }
    setQModalOpen(false);
  };

  const formatTimerSec = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // =========================================================================
  // 1. Short-Answer Self-Evaluation Screen
  // =========================================================================
  if (selfCheckState) {
    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-4xl mx-auto space-y-6">
        <div className="pb-4 border-b border-neutral-200 dark:border-neutral-800 space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-500">
            Final Step Before Scoring
          </p>
          <h1 className="text-2xl font-semibold text-neutral-950 dark:text-white">
            Verify Short-Answer Responses
          </h1>
          <p className="text-xs text-neutral-500">
            Compare your short-answer responses against the reference answers before recording your final attempt.
          </p>
        </div>

        <div className="space-y-4">
          {selfCheckState.pendingShortQuestions.map((qq, idx) => {
            const isMarkedCorrect = Boolean(selfCheckState.decisions[qq.id]);
            return (
              <div
                key={qq.id}
                className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 space-y-3"
              >
                <div className="text-xs font-mono text-neutral-400">
                  Short Answer {idx + 1} · {qq.marks} mark{qq.marks > 1 ? 's' : ''}
                </div>
                <p className="text-sm font-medium text-neutral-950 dark:text-white">{qq.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                    <div className="text-[11px] text-neutral-500 mb-1">Your Response</div>
                    <div className="text-neutral-950 dark:text-white">
                      {selfCheckState.answers[qq.id]}
                    </div>
                  </div>
                  <div className="p-3 rounded-md bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                    <div className="text-[11px] text-neutral-500 mb-1">Reference Answer</div>
                    <div className="text-neutral-950 dark:text-white font-medium">
                      {qq.correctAnswer}
                    </div>
                  </div>
                </div>
                {qq.explanation && (
                  <p className="text-xs text-neutral-500">Explanation: {qq.explanation}</p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSelfCheckState({
                        ...selfCheckState,
                        decisions: { ...selfCheckState.decisions, [qq.id]: true },
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      isMarkedCorrect
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    Mark Correct
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelfCheckState({
                        ...selfCheckState,
                        decisions: { ...selfCheckState.decisions, [qq.id]: false },
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      !isMarkedCorrect
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    Mark Incorrect
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            onClick={() =>
              finalizeAttempt(
                selfCheckState.quiz,
                selfCheckState.questions,
                selfCheckState.startedAt,
                selfCheckState.answers,
                selfCheckState.markedForReview,
                selfCheckState.timeTakenSeconds,
                selfCheckState.decisions
              )
            }
            className="px-5 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
          >
            Finalize &amp; View Results
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. Results & Attempt Review Screen
  // =========================================================================
  if (reviewingAttempt) {
    const attemptQuiz = quizzes.find((q) => q.id === reviewingAttempt.quizId);
    const qLookup = new Map(
      quizQuestions
        .filter((qq) => qq.quizId === reviewingAttempt.quizId)
        .map((qq) => [qq.id, qq])
    );

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setReviewingAttempt(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Quizzes</span>
          </button>

          {attemptQuiz && (
            <button
              onClick={() => startTestRunner(attemptQuiz, false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retake Quiz</span>
            </button>
          )}
        </div>

        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-widest text-neutral-500">
                Attempt Summary
              </p>
              <h1 className="text-2xl font-semibold text-neutral-950 dark:text-white mt-0.5">
                {reviewingAttempt.quizTitle}
              </h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold border ${
                reviewingAttempt.passed
                  ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                  : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
              }`}
            >
              {reviewingAttempt.passed ? 'Passed' : 'Needs Review'} · {reviewingAttempt.percentage}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800">
            <div className="p-4">
              <div className="text-xs text-neutral-500">Score</div>
              <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                {reviewingAttempt.obtainedMarks} / {reviewingAttempt.totalMarks}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-neutral-500">Correct</div>
              <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                {reviewingAttempt.correctCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-neutral-500">Incorrect</div>
              <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                {reviewingAttempt.incorrectCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-neutral-500">Unanswered</div>
              <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                {reviewingAttempt.unansweredCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-neutral-500">Time Taken</div>
              <div className="text-lg font-semibold font-mono text-neutral-950 dark:text-white">
                {formatTimerSec(reviewingAttempt.timeTakenSeconds)}
              </div>
            </div>
          </div>
        </div>

        {/* Question-by-question breakdown */}
        <div className="space-y-3">
          {reviewingAttempt.answers.map((ans, idx) => {
            const qq = qLookup.get(ans.questionId);
            return (
              <div
                key={ans.questionId}
                className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-neutral-500">Question {idx + 1}</span>
                  <span
                    className={
                      ans.isCorrect
                        ? 'font-semibold text-neutral-950 dark:text-white'
                        : 'text-neutral-500'
                    }
                  >
                    {ans.isCorrect ? `Correct (+${ans.marksAwarded})` : 'Incorrect (0)'}
                  </span>
                </div>
                <p className="text-sm font-medium text-neutral-950 dark:text-white">
                  {qq?.prompt || 'Question removed from quiz'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-1">
                  <div className="p-2.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
                    <span className="text-neutral-500">Your Answer: </span>
                    <span className="text-neutral-950 dark:text-white font-medium">
                      {ans.userAnswer || 'Unanswered'}
                    </span>
                  </div>
                  {qq && (
                    <div className="p-2.5 rounded border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950">
                      <span className="text-neutral-500">Correct Answer: </span>
                      <span className="text-neutral-950 dark:text-white font-medium">
                        {qq.correctAnswer}
                      </span>
                    </div>
                  )}
                </div>
                {qq?.explanation && (
                  <p className="text-xs text-neutral-500 pt-1">Explanation: {qq.explanation}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. Test-Taking Runner (1 question at a time + palette + draft recovery)
  // =========================================================================
  if (activeTest) {
    const currentQ = activeTest.questions[activeTest.currentIndex];
    const currentAnswer = activeTest.answers[currentQ.id] || '';
    const isMarked = activeTest.markedForReview.includes(currentQ.id);
    const answeredCount = activeTest.questions.filter(
      (qq) => (activeTest.answers[qq.id] || '').trim().length > 0
    ).length;

    const toggleMark = () => {
      setActiveTest((prev) => {
        if (!prev) return prev;
        const exists = prev.markedForReview.includes(currentQ.id);
        return {
          ...prev,
          markedForReview: exists
            ? prev.markedForReview.filter((id) => id !== currentQ.id)
            : [...prev.markedForReview, currentQ.id],
        };
      });
    };

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-6">
        {/* Top Runner Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTest(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Save &amp; Exit</span>
            </button>
            <span className="text-sm font-semibold text-neutral-950 dark:text-white">
              {activeTest.quiz.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeTest.remainingSeconds !== undefined && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white">
                <Clock className="w-3.5 h-3.5" />
                <span>{formatTimerSec(activeTest.remainingSeconds)}</span>
              </span>
            )}
            <button
              onClick={() =>
                startTimerForLearningItem({
                  type: 'quiz',
                  id: activeTest.quiz.id,
                  title: activeTest.quiz.title,
                  subjectId: activeTest.quiz.subjectId,
                  chapterId: activeTest.quiz.chapterId,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
            >
              <Play className="w-3 h-3" />
              <span>Focus Timer</span>
            </button>
            <button
              onClick={() => setSubmitConfirmOpen(true)}
              className="px-4 py-1.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              Submit Test
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Question Card */}
          <div className="lg:col-span-8 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span className="font-mono">
                Question {activeTest.currentIndex + 1} of {activeTest.questions.length} ·{' '}
                {currentQ.marks} mark{currentQ.marks > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={toggleMark}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs ${
                  isMarked
                    ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950'
                    : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <Flag className="w-3 h-3" />
                <span>{isMarked ? 'Marked' : 'Mark for Review'}</span>
              </button>
            </div>

            <h2 className="text-base sm:text-lg font-medium text-neutral-950 dark:text-white leading-relaxed whitespace-pre-wrap">
              {currentQ.prompt}
            </h2>

            {currentQ.type === 'short_answer' ? (
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500">Your Answer</label>
                <textarea
                  rows={4}
                  value={currentAnswer}
                  onChange={(e) =>
                    setActiveTest((prev) =>
                      prev
                        ? {
                            ...prev,
                            answers: { ...prev.answers, [currentQ.id]: e.target.value },
                          }
                        : prev
                    )
                  }
                  placeholder="Write your short response..."
                  className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                {currentQ.options.map((opt) => {
                  const selected = currentAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setActiveTest((prev) =>
                          prev
                            ? {
                                ...prev,
                                answers: { ...prev.answers, [currentQ.id]: opt },
                              }
                            : prev
                        )
                      }
                      className={`w-full text-left px-4 py-3 rounded-md border text-sm transition-colors ${
                        selected
                          ? 'border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950 font-medium'
                          : 'border-neutral-200 dark:border-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                onClick={() =>
                  setActiveTest((prev) =>
                    prev ? { ...prev, currentIndex: Math.max(0, prev.currentIndex - 1) } : prev
                  )
                }
                disabled={activeTest.currentIndex === 0}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 disabled:opacity-40"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              {activeTest.currentIndex < activeTest.questions.length - 1 ? (
                <button
                  onClick={() =>
                    setActiveTest((prev) =>
                      prev
                        ? {
                            ...prev,
                            currentIndex: Math.min(prev.questions.length - 1, prev.currentIndex + 1),
                          }
                        : prev
                    )
                  }
                  className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  <span>Next Question</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => setSubmitConfirmOpen(true)}
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Review &amp; Submit
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator Palette */}
          <div className="lg:col-span-4 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-950 dark:text-white">
                Question Navigator
              </span>
              <span className="font-mono text-neutral-500">
                {answeredCount}/{activeTest.questions.length} answered
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {activeTest.questions.map((qq, idx) => {
                const isCurr = idx === activeTest.currentIndex;
                const isAns = Boolean((activeTest.answers[qq.id] || '').trim());
                const flagged = activeTest.markedForReview.includes(qq.id);
                return (
                  <button
                    key={qq.id}
                    onClick={() =>
                      setActiveTest((prev) => (prev ? { ...prev, currentIndex: idx } : prev))
                    }
                    className={`h-9 rounded text-xs font-mono font-medium border relative transition-colors ${
                      isCurr
                        ? 'border-neutral-950 dark:border-white ring-1 ring-neutral-950 dark:ring-white'
                        : isAns
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span
                        className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-neutral-500"
                        title="Marked for review"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-neutral-500 space-y-1 pt-2 border-t border-neutral-200 dark:border-neutral-800">
              <p>Progress is automatically saved on this device if you refresh.</p>
            </div>
          </div>
        </div>

        {/* Submit Confirmation Modal */}
        {submitConfirmOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
            role="dialog"
            aria-modal="true"
            onClick={() => setSubmitConfirmOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-ff-modal w-full max-w-sm bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                Submit practice quiz?
              </h3>
              <div className="text-xs text-neutral-500 space-y-1 font-mono tabular-nums">
                <div>
                  Answered: {answeredCount} / {activeTest.questions.length}
                </div>
                <div>Unanswered: {activeTest.questions.length - answeredCount}</div>
                <div>Marked for review: {activeTest.markedForReview.length}</div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setSubmitConfirmOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
                >
                  Continue Editing
                </button>
                <button
                  onClick={() => triggerQuizSubmit(activeTest)}
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  Submit Quiz
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // 4. Quiz Detail & Question Builder View
  // =========================================================================
  if (activeQuiz) {
    const subj = activeQuiz.subjectId ? subjectMap.get(activeQuiz.subjectId) : undefined;
    const chap = activeQuiz.chapterId ? chapterMap.get(activeQuiz.chapterId) : undefined;
    const quizAtts = quizAttempts.filter((a) => a.quizId === activeQuiz.id);
    const hasDraft = Boolean(draftsMap[activeQuiz.id]);

    return (
      <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
        <div className="space-y-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <button
            onClick={() => setSelectedQuizId(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Quiz Library</span>
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                {subj && <span className="font-medium text-neutral-800 dark:text-neutral-200">{subj.name}</span>}
                {chap && <span>· {chap.title}</span>}
                <span>·</span>
                <span className="font-mono">
                  {activeQuizQuestions.length} questions · Pass {activeQuiz.passingPercentage}%
                  {activeQuiz.timeLimitMinutes ? ` · ${activeQuiz.timeLimitMinutes}m limit` : ''}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {activeQuiz.title}
              </h1>
              {activeQuiz.description && (
                <p className="text-sm text-neutral-500 max-w-2xl">{activeQuiz.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasDraft && (
                <button
                  onClick={() => startTestRunner(activeQuiz, true)}
                  disabled={activeQuizQuestions.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold border border-neutral-950 dark:border-white text-neutral-950 dark:text-white rounded-md"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume Draft</span>
                </button>
              )}
              <button
                onClick={() => startTestRunner(activeQuiz, false)}
                disabled={activeQuizQuestions.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-40 min-h-[42px]"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Practice Test</span>
              </button>
              <button
                onClick={() =>
                  startTimerForLearningItem({
                    type: 'quiz',
                    id: activeQuiz.id,
                    title: activeQuiz.title,
                    subjectId: activeQuiz.subjectId,
                    chapterId: activeQuiz.chapterId,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 min-h-[42px]"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Focus</span>
              </button>
              <button
                onClick={openCreateQuestionModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[42px]"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Questions Builder List */}
          <div className="lg:col-span-8 space-y-3">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Questions ({activeQuizQuestions.length})
            </h2>

            {activeQuizQuestions.length === 0 ? (
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-10 text-center space-y-3">
                <ClipboardCheck className="w-7 h-7 text-neutral-400 mx-auto" />
                <p className="text-sm font-medium text-neutral-950 dark:text-white">
                  No questions added yet
                </p>
                <p className="text-xs text-neutral-500">
                  Add Multiple Choice, True/False, or Short Answer questions to take this quiz.
                </p>
                <button
                  onClick={openCreateQuestionModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Question</span>
                </button>
              </div>
            ) : (
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] divide-y divide-neutral-200 dark:divide-neutral-800">
                {activeQuizQuestions.map((qq, idx) => (
                  <div key={qq.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-neutral-400 uppercase">
                        <span>Q{idx + 1}</span>
                        <span>·</span>
                        <span>{qq.type.replace('_', ' ')}</span>
                        <span>·</span>
                        <span>{qq.marks} marks</span>
                      </div>
                      <p className="text-sm font-medium text-neutral-950 dark:text-white">
                        {qq.prompt}
                      </p>
                      <p className="text-xs text-neutral-500">
                        Answer:{' '}
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {qq.correctAnswer}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openEditQuestionModal(qq)}
                        className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                        aria-label="Edit question"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmDeleteQuestion(qq)}
                        className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                        aria-label="Delete question"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quiz Attempts Sidebar */}
          <div className="lg:col-span-4 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Past Attempts ({quizAtts.length})
            </h2>
            {quizAtts.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No completed attempts recorded for this quiz yet.
              </p>
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {quizAtts.slice(0, 10).map((att) => (
                  <div key={att.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-semibold text-neutral-950 dark:text-white">
                        {att.percentage}% ({att.obtainedMarks}/{att.totalMarks})
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {new Date(att.completedAt).toLocaleDateString()} ·{' '}
                        {att.passed ? 'Passed' : 'Needs Review'}
                      </div>
                    </div>
                    <button
                      onClick={() => setReviewingAttempt(att)}
                      className="text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:underline"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Question Create / Edit Modal */}
        {qModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
            role="dialog"
            aria-modal="true"
            onClick={() => setQModalOpen(false)}
          >
            <form
              onSubmit={handleSaveQuestion}
              onClick={(e) => e.stopPropagation()}
              className="animate-ff-modal w-full max-w-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                  {editingQuestion ? 'Edit Question' : 'Add Question'}
                </h3>
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                  aria-label="Close question dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Type
                  </label>
                  <select
                    value={qType}
                    onChange={(e) => {
                      const next = e.target.value as QuestionType;
                      setQType(next);
                      setQCorrectAnswer(next === 'true_false' ? 'True' : '');
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  >
                    <option value="multiple_choice">Multiple Choice</option>
                    <option value="true_false">True / False</option>
                    <option value="short_answer">Short Answer</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Marks
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={qMarks}
                    onChange={(e) => setQMarks(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Difficulty
                  </label>
                  <select
                    value={qDifficulty}
                    onChange={(e) => setQDifficulty(e.target.value as FlashcardDifficulty)}
                    className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Question Prompt
                </label>
                <textarea
                  required
                  rows={3}
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Enter question..."
                  className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                />
              </div>

              {qType === 'multiple_choice' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Options (select the correct answer radio)
                  </label>
                  {qOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="mcq-correct"
                        checked={Boolean(opt.trim() && qCorrectAnswer === opt.trim())}
                        onChange={() => setQCorrectAnswer(opt.trim())}
                        disabled={!opt.trim()}
                        aria-label={`Mark option ${idx + 1} correct`}
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const val = e.target.value;
                          const prevTrimmed = qOptions[idx].trim();
                          const next = [...qOptions];
                          next[idx] = val;
                          setQOptions(next);
                          if (prevTrimmed && qCorrectAnswer === prevTrimmed) {
                            setQCorrectAnswer(val.trim());
                          }
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {qType === 'true_false' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Correct Answer
                  </label>
                  <div className="flex gap-2">
                    {['True', 'False'].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setQCorrectAnswer(val)}
                        className={`flex-1 py-2 text-xs font-medium rounded-md border ${
                          qCorrectAnswer === val
                            ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                            : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {qType === 'short_answer' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    Reference Correct Answer
                  </label>
                  <input
                    type="text"
                    required
                    value={qCorrectAnswer}
                    onChange={(e) => setQCorrectAnswer(e.target.value)}
                    placeholder="Expected answer..."
                    className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Explanation (Optional)
                </label>
                <textarea
                  rows={2}
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Why this answer is correct..."
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                />
              </div>

              {qError && <p className="text-xs text-neutral-600">{qError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  {editingQuestion ? 'Save Question' : 'Add Question'}
                </button>
              </div>
            </form>
          </div>
        )}

        <ConfirmDialog
          isOpen={Boolean(confirmDeleteQuestion)}
          title="Delete question?"
          description="This question will be permanently removed from the quiz."
          confirmLabel="Delete Question"
          tone="destructive"
          onCancel={() => setConfirmDeleteQuestion(null)}
          onConfirm={() => {
            if (!confirmDeleteQuestion) return;
            deleteQuizQuestion(activeQuiz.id, confirmDeleteQuestion.id);
            setConfirmDeleteQuestion(null);
            showToast({ title: 'Question deleted' });
          }}
        />
      </div>
    );
  }

  // =========================================================================
  // 5. Quiz Library & Analytics Main View
  // =========================================================================
  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-widest text-neutral-500">
            Learning Workspace
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-1">
            Quizzes &amp; Practice Tests
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Timed or untimed self-tests with real attempt history and accuracy analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-neutral-200 dark:border-neutral-800 rounded-md p-0.5 bg-neutral-50 dark:bg-neutral-950">
            <button
              onClick={() => setMainTab('library')}
              className={`px-3 py-1.5 text-xs font-medium rounded ${
                mainTab === 'library'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Quiz Library ({quizzes.length})
            </button>
            <button
              onClick={() => setMainTab('analytics')}
              className={`px-3 py-1.5 text-xs font-medium rounded ${
                mainTab === 'analytics'
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Analytics ({analytics.totalAttempts})
            </button>
          </div>

          <button
            onClick={openCreateQuizModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md min-h-[38px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Quiz</span>
          </button>
        </div>
      </div>

      {mainTab === 'analytics' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
            <div className="p-5">
              <div className="text-xs text-neutral-500">Total Attempts</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {analytics.totalAttempts}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">Average Score</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {analytics.averagePercentage}%
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">Best Score</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {analytics.bestPercentage}%
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-neutral-500">Pass Rate</div>
              <div className="text-2xl font-semibold font-mono text-neutral-950 dark:text-white mt-1">
                {analytics.passRate}%
              </div>
            </div>
          </div>

          {analytics.totalAttempts === 0 ? (
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-2">
              <BarChart3 className="w-8 h-8 text-neutral-400 mx-auto" />
              <p className="text-sm font-semibold text-neutral-950 dark:text-white">
                No completed quiz attempts yet
              </p>
              <p className="text-xs text-neutral-500">
                Complete a practice test to track subject accuracy and identify weak chapters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Subject Accuracy */}
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 space-y-4">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Accuracy by Subject
                </h2>
                <div className="space-y-3">
                  {analytics.accuracyBySubject.map((item) => {
                    const subj = subjectMap.get(item.subjectId);
                    return (
                      <div key={item.subjectId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-neutral-900 dark:text-neutral-100">
                            {subj ? subj.name : 'General'}
                          </span>
                          <span className="font-mono text-neutral-500">
                            {item.avgPercentage}% avg · {item.attemptsCount} attempt
                            {item.attemptsCount > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-neutral-950 dark:bg-white"
                            style={{ width: `${item.avgPercentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {analytics.weakChapters.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Weak Chapters (&lt; 75% Avg)
                    </h3>
                    {analytics.weakChapters.map((w) => {
                      const chap = chapterMap.get(w.chapterId);
                      return (
                        <div
                          key={w.chapterId}
                          className="flex items-center justify-between text-xs py-1"
                        >
                          <span className="text-neutral-800 dark:text-neutral-200">
                            {w.chapterTitle} ({w.avgPercentage}%)
                          </span>
                          {chap && (
                            <button
                              onClick={() => openChapterDetail(chap.subjectId, chap.id)}
                              className="text-xs font-medium underline text-neutral-700 dark:text-neutral-300"
                            >
                              Revise Chapter
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Attempt History */}
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-6 space-y-4">
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Recent Attempt History
                </h2>
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {analytics.recentAttempts.map((att) => (
                    <div key={att.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-950 dark:text-white truncate">
                          {att.quizTitle}
                        </p>
                        <p className="text-[11px] font-mono text-neutral-500">
                          {att.percentage}% ({att.obtainedMarks}/{att.totalMarks}) ·{' '}
                          {att.passed ? 'Passed' : 'Needs Review'} ·{' '}
                          {new Date(att.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setReviewingAttempt(att)}
                          className="text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:underline"
                        >
                          Review
                        </button>
                        <button
                          onClick={() => setConfirmDeleteAttempt(att)}
                          className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                          aria-label="Delete attempt"
                          title="Delete attempt"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search quizzes..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none focus:border-neutral-950 dark:focus:border-white"
              />
            </div>

            <select
              value={filterSubjectId}
              onChange={(e) => {
                setFilterSubjectId(e.target.value);
                setFilterChapterId('');
              }}
              aria-label="Filter quizzes by subject"
              className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
            >
              <option value="">All Subjects</option>
              {subjectRecords.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={filterChapterId}
              onChange={(e) => setFilterChapterId(e.target.value)}
              aria-label="Filter quizzes by chapter"
              className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
            >
              <option value="">All Chapters</option>
              {filterChapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {filteredQuizzes.length === 0 ? (
            <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-12 text-center space-y-3">
              <ClipboardCheck className="w-8 h-8 text-neutral-400 mx-auto" />
              <h2 className="text-base font-semibold text-neutral-950 dark:text-white">
                No quizzes found
              </h2>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                Build custom MCQ, True/False, and Short-Answer quizzes to test recall before exams.
              </p>
              <button
                onClick={openCreateQuizModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create First Quiz</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredQuizzes.map((quiz) => {
                const qCount = quizQuestions.filter((qq) => qq.quizId === quiz.id).length;
                const subj = quiz.subjectId ? subjectMap.get(quiz.subjectId) : undefined;
                const chap = quiz.chapterId ? chapterMap.get(quiz.chapterId) : undefined;
                const quizAtts = quizAttempts.filter((a) => a.quizId === quiz.id);
                const bestPct =
                  quizAtts.length > 0 ? Math.max(...quizAtts.map((a) => a.percentage)) : null;
                const hasDraft = Boolean(draftsMap[quiz.id]);

                return (
                  <div
                    key={quiz.id}
                    className="border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          onClick={() => setSelectedQuizId(quiz.id)}
                          className="text-left text-base font-semibold text-neutral-950 dark:text-white hover:underline"
                        >
                          {quiz.title}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditQuizModal(quiz)}
                            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                            aria-label="Edit quiz"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteQuiz(quiz)}
                            className="p-1.5 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                            aria-label="Delete quiz"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-neutral-500">
                        {subj ? subj.name : 'General'}
                        {chap ? ` · ${chap.title}` : ''}
                      </div>

                      {quiz.description && (
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                          {quiz.description}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-neutral-500">
                        <span>{qCount} questions</span>
                        {quiz.timeLimitMinutes && <span>{quiz.timeLimitMinutes}m limit</span>}
                        <span>Pass {quiz.passingPercentage}%</span>
                        {bestPct !== null && (
                          <span className="text-neutral-950 dark:text-white font-semibold">
                            Best: {bestPct}%
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => startTestRunner(quiz, hasDraft)}
                          disabled={qCount === 0}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md disabled:opacity-40"
                        >
                          <Play className="w-3 h-3" />
                          <span>{hasDraft ? 'Resume Test' : 'Start Test'}</span>
                        </button>
                        <button
                          onClick={() => setSelectedQuizId(quiz.id)}
                          className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-800 dark:text-neutral-200"
                        >
                          Questions
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Quiz Create / Edit Modal */}
      {quizModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          onClick={() => setQuizModalOpen(false)}
        >
          <form
            onSubmit={handleSaveQuiz}
            onClick={(e) => e.stopPropagation()}
            className="animate-ff-modal w-full max-w-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
                {editingQuiz ? 'Edit Quiz' : 'New Quiz'}
              </h3>
              <button
                type="button"
                onClick={() => setQuizModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                aria-label="Close quiz dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Quiz Title
              </label>
              <input
                required
                autoFocus
                type="text"
                value={quizTitle}
                onChange={(e) => {
                  setQuizTitle(e.target.value);
                  if (quizError) setQuizError('');
                }}
                placeholder="e.g., Chapter 3 Mock Quiz"
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Description (Optional)
              </label>
              <textarea
                rows={2}
                value={quizDesc}
                onChange={(e) => setQuizDesc(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Subject
                </label>
                <select
                  value={quizSubjectId}
                  onChange={(e) => {
                    setQuizSubjectId(e.target.value);
                    setQuizChapterId('');
                    setQuizTopicId('');
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {subjectRecords.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Chapter
                </label>
                <select
                  value={quizChapterId}
                  onChange={(e) => {
                    setQuizChapterId(e.target.value);
                    setQuizTopicId('');
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                >
                  <option value="">No Chapter</option>
                  {quizFormChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.chapterNumber !== undefined ? `Ch ${c.chapterNumber}: ` : ''}
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {quizFormTopics.length > 0 && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Topic (Optional)
                </label>
                <select
                  value={quizTopicId}
                  onChange={(e) => setQuizTopicId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                >
                  <option value="">No Topic</option>
                  {quizFormTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Time Limit (minutes, optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={quizTimeLimit}
                  onChange={(e) => {
                    setQuizTimeLimit(e.target.value);
                    if (quizError) setQuizError('');
                  }}
                  placeholder="Untimed"
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Passing Percentage (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={quizPassingPct}
                  onChange={(e) => {
                    setQuizPassingPct(e.target.value);
                    if (quizError) setQuizError('');
                  }}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-950 dark:text-white focus:outline-none"
                />
              </div>
            </div>

            {quizError && (
              <p className="text-xs text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 px-3 py-2 rounded-md">
                {quizError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuizModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                {editingQuiz ? 'Save Quiz' : 'Create Quiz'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteQuiz)}
        title="Delete quiz?"
        description={
          confirmDeleteQuiz
            ? `"${confirmDeleteQuiz.title}" and its questions will be permanently deleted. Past attempts in Analytics remain intact.`
            : ''
        }
        confirmLabel="Delete Quiz"
        tone="danger"
        onCancel={() => setConfirmDeleteQuiz(null)}
        onConfirm={() => {
          if (!confirmDeleteQuiz) return;
          const title = confirmDeleteQuiz.title;
          deleteQuiz(confirmDeleteQuiz.id);
          setConfirmDeleteQuiz(null);
          showToast({ title: 'Quiz deleted', description: title });
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteAttempt)}
        title="Delete quiz attempt?"
        description={
          confirmDeleteAttempt
            ? `Remove this attempt (${confirmDeleteAttempt.percentage}%) for "${confirmDeleteAttempt.quizTitle}" from Analytics?`
            : ''
        }
        confirmLabel="Delete Attempt"
        tone="danger"
        onCancel={() => setConfirmDeleteAttempt(null)}
        onConfirm={() => {
          if (!confirmDeleteAttempt) return;
          deleteQuizAttempt(confirmDeleteAttempt.id);
          setConfirmDeleteAttempt(null);
          showToast({ title: 'Quiz attempt deleted' });
        }}
      />
    </div>
  );
};
