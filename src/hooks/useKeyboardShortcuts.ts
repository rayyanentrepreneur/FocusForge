import { useEffect } from 'react';
import { useApp } from '../context/AppContext';

export function useKeyboardShortcuts() {
  const {
    activeTab,
    setActiveTab,
    quickNewTaskModalOpen,
    setQuickNewTaskModalOpen,
    quickNewSubjectModalOpen,
    setQuickNewSubjectModalOpen,
    quickNewAssignmentModalOpen,
    setQuickNewAssignmentModalOpen,
    quickNewExamModalOpen,
    setQuickNewExamModalOpen,
    quickNewDeckModalOpen,
    setQuickNewDeckModalOpen,
    quickNewQuizModalOpen,
    setQuickNewQuizModalOpen,
    quickNewDeckModalOpen,
    setQuickNewDeckModalOpen,
    quickNewQuizModalOpen,
    setQuickNewQuizModalOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    onboardingModalOpen,
    setOnboardingModalOpen,
    authModalOpen,
    setAuthModalOpen,
    globalSearchOpen,
    setGlobalSearchOpen,
    focusModeOpen,
    setFocusModeOpen,
    timerIsRunning,
    timerIsPaused,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
  } = useApp();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen(!globalSearchOpen);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (globalSearchOpen) {
          setGlobalSearchOpen(false);
          return;
        }
        if (authModalOpen) {
          setAuthModalOpen(false);
          return;
        }
        if (shortcutsModalOpen) {
          setShortcutsModalOpen(false);
          return;
        }
        if (quickNewTaskModalOpen) {
          setQuickNewTaskModalOpen(false);
          return;
        }
        if (quickNewSubjectModalOpen) {
          setQuickNewSubjectModalOpen(false);
          return;
        }
        if (quickNewAssignmentModalOpen) {
          setQuickNewAssignmentModalOpen(false);
          return;
        }
        if (quickNewExamModalOpen) {
          setQuickNewExamModalOpen(false);
          return;
        }
        if (quickNewDeckModalOpen) {
          setQuickNewDeckModalOpen(false);
          return;
        }
        if (quickNewQuizModalOpen) {
          setQuickNewQuizModalOpen(false);
          return;
        }
        if (onboardingModalOpen) {
          setOnboardingModalOpen(false);
          return;
        }
        if (focusModeOpen) {
          setFocusModeOpen(false);
          return;
        }
        if (isTyping) {
          target.blur();
          return;
        }
      }

      if (isTyping) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsModalOpen(!shortcutsModalOpen);
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setGlobalSearchOpen(true);
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        setQuickNewTaskModalOpen(true);
        return;
      }

      if (key === 't') {
        e.preventDefault();
        setActiveTab('tasks');
        return;
      }

      if (key === 'p') {
        e.preventDefault();
        setActiveTab('planner');
        return;
      }

      if (key === 'd') {
        e.preventDefault();
        setActiveTab('dashboard');
        return;
      }

      if (key === 'b') {
        e.preventDefault();
        setActiveTab('subjects');
        return;
      }

      if (key === 'y') {
        e.preventDefault();
        setActiveTab('syllabus');
        return;
      }

      if (key === 'g') {
        e.preventDefault();
        setActiveTab('assignments');
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        setActiveTab('timetable');
        return;
      }

      if (key === 'e') {
        e.preventDefault();
        setActiveTab('exams');
        return;
      }

      if (key === 'o') {
        e.preventDefault();
        setActiveTab('notes');
        return;
      }

      if (key === 'c') {
        e.preventDefault();
        setActiveTab('flashcards');
        return;
      }

      if (key === 'q') {
        e.preventDefault();
        setActiveTab('quizzes');
        return;
      }

      if (key === 'l') {
        e.preventDefault();
        setActiveTab('materials');
        return;
      }

      if (key === 'h') {
        e.preventDefault();
        setActiveTab('history');
        return;
      }

      if (key === 'a') {
        e.preventDefault();
        setActiveTab('analytics');
        return;
      }

      if (key === 'w') {
        e.preventDefault();
        setActiveTab('review');
        return;
      }

      if (e.key === ',') {
        e.preventDefault();
        setActiveTab('settings');
        return;
      }

      if (key === 'f') {
        e.preventDefault();
        setFocusModeOpen(!focusModeOpen);
        return;
      }

      if (key === 's') {
        e.preventDefault();
        if (activeTab !== 'timer') {
          setActiveTab('timer');
          if (!timerIsRunning) startTimer();
          else if (timerIsPaused) resumeTimer();
        } else {
          if (timerIsRunning && !timerIsPaused) pauseTimer();
          else if (timerIsPaused) resumeTimer();
          else startTimer();
        }
        return;
      }

      if (activeTab === 'timer' || focusModeOpen) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (timerIsRunning && !timerIsPaused) pauseTimer();
          else if (timerIsPaused) resumeTimer();
          else startTimer();
          return;
        }
        if (key === 'r' && !focusModeOpen) {
          e.preventDefault();
          resetTimer();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTab,
    setActiveTab,
    quickNewTaskModalOpen,
    setQuickNewTaskModalOpen,
    quickNewSubjectModalOpen,
    setQuickNewSubjectModalOpen,
    quickNewAssignmentModalOpen,
    setQuickNewAssignmentModalOpen,
    quickNewExamModalOpen,
    setQuickNewExamModalOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    onboardingModalOpen,
    setOnboardingModalOpen,
    authModalOpen,
    setAuthModalOpen,
    globalSearchOpen,
    setGlobalSearchOpen,
    focusModeOpen,
    setFocusModeOpen,
    timerIsRunning,
    timerIsPaused,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
  ]);
}
