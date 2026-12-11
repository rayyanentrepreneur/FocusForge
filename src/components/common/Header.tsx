import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  CloudOff,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  History,
  Keyboard,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Settings,
  StickyNote,
  Sun,
  Timer,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { ActiveTab } from '../../types';

export const Header: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    settings,
    toggleTheme,
    setQuickNewTaskModalOpen,
    setQuickNewSubjectModalOpen,
    setQuickNewAssignmentModalOpen,
    setQuickNewExamModalOpen,
    setQuickNewDeckModalOpen,
    setQuickNewQuizModalOpen,
    addNote,
    openNoteDetail,
    setShortcutsModalOpen,
    setGlobalSearchOpen,
    currentUser,
    guestMode,
    signOutUser,
    setAuthModalOpen,
    setAuthModalTab,
    isOnline,
    syncStatus,
    pendingSyncCount,
    lastSyncedAt,
    syncNow,
    timerIsRunning,
    timerIsPaused,
    timerRemainingMs,
    startTimer,
    pauseTimer,
    resumeTimer,
    setSelectedSubjectId,
    setSelectedChapterId,
    setSelectedExamId,
    setSelectedNoteId,
    setSelectedDeckId,
    setSelectedQuizId,
    setSelectedMaterialId,
  } = useApp();

  const { showToast } = useToast();
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [manualSyncing, setManualSyncing] = useState(false);

  useEffect(() => {
    const onToggleDrawer = () => setMobileMenuOpen((prev) => !prev);
    window.addEventListener('ff:toggle-mobile-drawer', onToggleDrawer);
    return () => window.removeEventListener('ff:toggle-mobile-drawer', onToggleDrawer);
  }, []);

  useEffect(() => {
    if (!syncMenuOpen && !quickActionsOpen && !mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSyncMenuOpen(false);
        setQuickActionsOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [syncMenuOpen, quickActionsOpen, mobileMenuOpen]);

  const navigateFromDrawer = (tab: ActiveTab) => {
    if (tab !== 'subjects') {
      setSelectedSubjectId(null);
      setSelectedChapterId(null);
    }
    if (tab !== 'exams') setSelectedExamId(null);
    if (tab !== 'notes') setSelectedNoteId(null);
    if (tab !== 'flashcards') setSelectedDeckId(null);
    if (tab !== 'quizzes') setSelectedQuizId(null);
    if (tab !== 'materials') setSelectedMaterialId(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const getPageTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'Dashboard';
      case 'tasks':
        return 'My Tasks';
      case 'planner':
        return 'Study Planner';
      case 'timer':
        return 'Focus Timer';
      case 'subjects':
        return 'Subjects';
      case 'syllabus':
        return 'Syllabus Tracker';
      case 'assignments':
        return 'Assignments';
      case 'timetable':
        return 'Class Timetable';
      case 'exams':
        return 'Exam Planner';
      case 'notes':
        return 'Notes';
      case 'flashcards':
        return 'Flashcards';
      case 'quizzes':
        return 'Quizzes';
      case 'materials':
        return 'Study Materials';
      case 'analytics':
        return 'Analytics';
      case 'review':
        return 'Weekly Review';
      case 'history':
        return 'Study History';
      case 'settings':
        return 'Settings';
      default:
        return 'FocusForge';
    }
  };

  const handleManualSync = async () => {
    setManualSyncing(true);
    try {
      await syncNow();
      showToast({ title: 'Cloud sync complete', variant: 'success' });
    } catch {
      showToast({
        title: 'Sync paused',
        description: 'Changes remain saved locally and will retry automatically.',
        variant: 'error',
      });
    } finally {
      setManualSyncing(false);
    }
  };

  const formatLastSync = () => {
    if (!lastSyncedAt) return 'Never';
    const diffSec = Math.floor((Date.now() - lastSyncedAt.getTime()) / 1000);
    if (diffSec < 10) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    return lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const mins = Math.floor(timerRemainingMs / 60000);
  const secs = Math.floor((timerRemainingMs % 60000) / 1000);
  const timerFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const quickActions = [
    {
      label: 'New Task',
      icon: CheckSquare,
      shortcut: 'N',
      action: () => setQuickNewTaskModalOpen(true),
    },
    {
      label: 'New Note',
      icon: StickyNote,
      action: () => {
        const created = addNote({ title: 'Untitled Note' });
        openNoteDetail(created.id);
      },
    },
    {
      label: 'New Subject',
      icon: BookOpen,
      action: () => setQuickNewSubjectModalOpen(true),
    },
    {
      label: 'New Assignment',
      icon: FileText,
      action: () => setQuickNewAssignmentModalOpen(true),
    },
    {
      label: 'New Exam',
      icon: GraduationCap,
      action: () => setQuickNewExamModalOpen(true),
    },
    {
      label: 'New Flashcard Deck',
      icon: Layers,
      action: () => {
        setActiveTab('flashcards');
        setQuickNewDeckModalOpen(true);
      },
    },
    {
      label: 'New Quiz',
      icon: HelpCircle,
      action: () => {
        setActiveTab('quizzes');
        setQuickNewQuizModalOpen(true);
      },
    },
    {
      label: timerIsRunning && !timerIsPaused ? 'Open Focus Timer' : 'Start Focus Session',
      icon: Timer,
      shortcut: 'S',
      action: () => {
        if (!timerIsRunning) startTimer();
        else if (timerIsPaused) resumeTimer();
        setActiveTab('timer');
      },
    },
  ];

  const drawerGroups: { title: string; items: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] }[] = [
    {
      title: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'timer', label: 'Focus Timer', icon: Timer },
        { id: 'tasks', label: 'My Tasks', icon: CheckSquare },
        { id: 'planner', label: 'Study Planner', icon: CalendarDays },
      ],
    },
    {
      title: 'Academics',
      items: [
        { id: 'subjects', label: 'Subjects', icon: BookOpen },
        { id: 'syllabus', label: 'Syllabus Tracker', icon: ListChecks },
        { id: 'assignments', label: 'Assignments', icon: FileText },
        { id: 'timetable', label: 'Class Timetable', icon: CalendarClock },
        { id: 'exams', label: 'Exam Planner', icon: GraduationCap },
      ],
    },
    {
      title: 'Learning',
      items: [
        { id: 'notes', label: 'Notes', icon: StickyNote },
        { id: 'flashcards', label: 'Flashcards', icon: Layers },
        { id: 'quizzes', label: 'Quizzes', icon: HelpCircle },
        { id: 'materials', label: 'Study Materials', icon: FolderOpen },
      ],
    },
    {
      title: 'Progress & Account',
      items: [
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'history', label: 'Study History', icon: History },
        { id: 'review', label: 'Weekly Review', icon: ClipboardCheck },
        { id: 'settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const displayName =
    currentUser?.displayName || settings.studentName || currentUser?.email?.split('@')[0] || 'Student';

  return (
    <>
      {!isOnline && (
        <div className="bg-neutral-100 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 px-4 sm:px-6 py-1 flex items-center justify-between text-xs text-neutral-700 dark:text-neutral-300">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Offline mode active. Changes are saved locally and will sync on reconnection.
            </span>
          </div>
          {pendingSyncCount > 0 && (
            <span className="font-mono text-[11px] shrink-0 ml-2">
              {pendingSyncCount} queued
            </span>
          )}
        </div>
      )}

      <header className="h-12 sm:h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] px-3.5 sm:px-6 flex items-center justify-between gap-2.5 sticky top-0 z-20 shrink-0">
        {/* Left: Mobile Drawer Trigger + Page Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white rounded-md border border-neutral-200 dark:border-neutral-800"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="font-semibold text-sm sm:text-base tracking-tight text-neutral-950 dark:text-white truncate">
            {getPageTitle()}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Global Search */}
          <button
            onClick={() => setGlobalSearchOpen(true)}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 min-h-[36px] text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
            title="Search (/ or Cmd+K)"
            aria-label="Global search"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden lg:inline text-[10px] font-mono text-neutral-400">/</kbd>
          </button>

          {/* Sync Status */}
          <div className="relative">
            {currentUser ? (
              <button
                onClick={() => {
                  setQuickActionsOpen(false);
                  setSyncMenuOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
                title="Cloud Sync Status"
                aria-label="Cloud sync status"
              >
                {!isOnline ? (
                  <CloudOff className="w-3.5 h-3.5" />
                ) : syncStatus === 'syncing' || manualSyncing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Cloud className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {!isOnline
                    ? 'Offline'
                    : syncStatus === 'syncing' || manualSyncing
                    ? 'Syncing'
                    : pendingSyncCount > 0
                    ? `${pendingSyncCount} queued`
                    : 'Synced'}
                </span>
              </button>
            ) : (
              <button
                onClick={() => {
                  setAuthModalTab('login');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {syncMenuOpen && currentUser && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setSyncMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-64 rounded-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-lg p-3.5 z-40 text-xs space-y-3 animate-ff-modal">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-800">
                    <span className="font-semibold text-neutral-950 dark:text-white">
                      Cloud Sync
                    </span>
                    <span className="text-neutral-500">{isOnline ? 'Online' : 'Offline'}</span>
                  </div>
                  <div className="space-y-1.5 text-neutral-600 dark:text-neutral-400">
                    <div className="flex justify-between gap-2">
                      <span>Account</span>
                      <span className="font-mono text-neutral-950 dark:text-white truncate">
                        {currentUser.email || currentUser.displayName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pending queue</span>
                      <span className="font-mono text-neutral-950 dark:text-white">
                        {pendingSyncCount}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Last synced</span>
                      <span className="font-mono text-neutral-950 dark:text-white">
                        {formatLastSync()}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleManualSync}
                    disabled={!isOnline || manualSyncing}
                    className="w-full py-2 px-3 rounded-md bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${manualSyncing ? 'animate-spin' : ''}`} />
                    <span>{manualSyncing ? 'Syncing...' : 'Sync Now'}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label={settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Shortcuts Button */}
          <button
            onClick={() => setShortcutsModalOpen(true)}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="hidden sm:inline-flex p-2 min-w-[36px] min-h-[36px] items-center justify-center rounded-md text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
          >
            <Keyboard className="w-4 h-4" />
          </button>

          {/* Quick Actions Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setSyncMenuOpen(false);
                setQuickActionsOpen((prev) => !prev);
              }}
              aria-expanded={quickActionsOpen}
              aria-haspopup="menu"
              aria-label="Quick actions"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-900 rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quick Add</span>
              <ChevronDown className="w-3 h-3 text-neutral-400 hidden sm:inline" />
            </button>

            {quickActionsOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setQuickActionsOpen(false)} />
                <div
                  role="menu"
                  aria-label="Quick create actions"
                  className="absolute right-0 mt-2 w-56 rounded-md bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-lg py-1.5 z-40 text-xs animate-ff-modal"
                >
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    Create &amp; Focus
                  </div>
                  {quickActions.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        role="menuitem"
                        onClick={() => {
                          setQuickActionsOpen(false);
                          item.action();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900 hover:text-neutral-950 dark:hover:text-white transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.shortcut && (
                          <kbd className="text-[10px] font-mono text-neutral-400">{item.shortcut}</kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Primary Action / Active Timer Pill */}
          {timerIsRunning && !timerIsPaused ? (
            <button
              onClick={() => (activeTab === 'timer' ? pauseTimer() : setActiveTab('timer'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-mono font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>{timerFormatted}</span>
            </button>
          ) : activeTab !== 'timer' ? (
            <button
              onClick={() => {
                if (timerIsPaused) {
                  resumeTimer();
                } else {
                  startTimer();
                }
                setActiveTab('timer');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{timerIsPaused ? 'Resume' : 'Start Focus'}</span>
              <span className="sm:hidden">Focus</span>
            </button>
          ) : null}
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="relative w-72 max-w-[85vw] h-full bg-white dark:bg-[#0A0A0A] border-r border-neutral-200 dark:border-neutral-800 flex flex-col z-10 animate-ff-drawer"
          >
            <div className="h-14 px-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center text-xs font-bold">
                  FF
                </div>
                <span className="font-semibold text-sm text-neutral-950 dark:text-white">
                  FocusForge
                </span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-5">
              {drawerGroups.map((group) => (
                <div key={group.title} className="space-y-1">
                  <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400">
                    {group.title}
                  </div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => navigateFromDrawer(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-md text-xs text-left transition-colors ${
                          isActive
                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="p-3.5 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-neutral-950 dark:text-white truncate">
                    {displayName}
                  </div>
                  <div className="text-[11px] text-neutral-500 truncate">
                    {currentUser
                      ? currentUser.email || 'Cloud synced'
                      : guestMode
                      ? 'Local guest mode'
                      : 'Not signed in'}
                  </div>
                </div>
                {currentUser ? (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      signOutUser();
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-neutral-200 dark:border-neutral-800 rounded-md text-neutral-700 dark:text-neutral-300 min-h-[38px]"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthModalTab('login');
                      setAuthModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md font-medium min-h-[38px]"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
