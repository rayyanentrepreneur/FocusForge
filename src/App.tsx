/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ToastProvider } from './context/ToastContext';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { ToastContainer } from './components/common/ToastContainer';
import { LoadingSkeleton } from './components/common/LoadingSkeleton';
import { DashboardView } from './components/dashboard/DashboardView';
import { TasksView } from './components/tasks/TasksView';
import { PlannerView } from './components/planner/PlannerView';
import { FocusTimerView } from './components/timer/FocusTimerView';
import { FocusModeOverlay } from './components/timer/FocusModeOverlay';
import { SubjectsView } from './components/academics/SubjectsView';
import { SyllabusView } from './components/academics/SyllabusView';
import { AssignmentsView } from './components/academics/AssignmentsView';
import { TimetableView } from './components/academics/TimetableView';
import { ExamsView } from './components/academics/ExamsView';
import { NotesView } from './components/learning/NotesView';
import { FlashcardsView } from './components/learning/FlashcardsView';
import { QuizzesView } from './components/learning/QuizzesView';
import { MaterialsView } from './components/learning/MaterialsView';
import { SubjectModal } from './components/academics/SubjectModal';
import { AssignmentModal } from './components/academics/AssignmentModal';
import { ExamModal } from './components/academics/ExamModal';
import { HistoryView } from './components/history/HistoryView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { WeeklyReviewView } from './components/review/WeeklyReviewView';
import { SettingsView } from './components/settings/SettingsView';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { TaskModal } from './components/tasks/TaskModal';
import { ShortcutsModal } from './components/common/ShortcutsModal';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { AuthModal } from './components/auth/AuthModal';
import { AuthScreen } from './components/auth/AuthScreen';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

const AppContent: React.FC = () => {
  const {
    currentUser,
    authLoading,
    guestMode,
    activeTab,
    quickNewTaskModalOpen,
    setQuickNewTaskModalOpen,
    quickNewSubjectModalOpen,
    setQuickNewSubjectModalOpen,
    quickNewAssignmentModalOpen,
    setQuickNewAssignmentModalOpen,
    quickNewExamModalOpen,
    setQuickNewExamModalOpen,
  } = useApp();

  useKeyboardShortcuts();

  if (authLoading) {
    return <LoadingSkeleton />;
  }

  if (!currentUser && !guestMode) {
    return (
      <>
        <AuthScreen />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-white dark:bg-[#0A0A0A] text-neutral-950 dark:text-neutral-100">
      <Sidebar />

      <div className="flex flex-col flex-1 h-screen min-w-0 overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto pb-24 md:pb-12">
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'tasks' && <TasksView />}
          {activeTab === 'planner' && <PlannerView />}
          {activeTab === 'timer' && <FocusTimerView />}
          {activeTab === 'subjects' && <SubjectsView />}
          {activeTab === 'syllabus' && <SyllabusView />}
          {activeTab === 'assignments' && <AssignmentsView />}
          {activeTab === 'timetable' && <TimetableView />}
          {activeTab === 'exams' && <ExamsView />}
          {activeTab === 'notes' && <NotesView />}
          {activeTab === 'flashcards' && <FlashcardsView />}
          {activeTab === 'quizzes' && <QuizzesView />}
          {activeTab === 'materials' && <MaterialsView />}
          {activeTab === 'history' && <HistoryView />}
          {activeTab === 'analytics' && <AnalyticsView />}
          {activeTab === 'review' && <WeeklyReviewView />}
          {activeTab === 'settings' && <SettingsView />}
        </main>
      </div>

      <TaskModal
        isOpen={quickNewTaskModalOpen}
        onClose={() => setQuickNewTaskModalOpen(false)}
      />
      <SubjectModal
        isOpen={quickNewSubjectModalOpen}
        onClose={() => setQuickNewSubjectModalOpen(false)}
      />
      <AssignmentModal
        isOpen={quickNewAssignmentModalOpen}
        onClose={() => setQuickNewAssignmentModalOpen(false)}
      />
      <ExamModal
        isOpen={quickNewExamModalOpen}
        onClose={() => setQuickNewExamModalOpen(false)}
      />
      <OnboardingModal />
      <ShortcutsModal />
      <GlobalSearchModal />
      <AuthModal />
      <FocusModeOverlay />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppProvider>
          <AppContent />
        </AppProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
