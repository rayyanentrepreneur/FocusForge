import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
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
  Settings,
  StickyNote,
  Timer,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ActiveTab } from '../../types';
import { formatDateKey, formatMinutesReadable, getTodayFocusMinutes } from '../../utils/analytics';
import { getDailyRevisionQueue } from '../../utils/learning';

interface NavItem {
  id: ActiveTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  shortcut: string;
  badge?: number;
}

const SIDEBAR_COLLAPSED_KEY = 'ff_sidebar_collapsed';
const NAV_GROUPS_OPEN_KEY = 'ff_nav_groups_open';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    sessions,
    tasks,
    assignments,
    exams,
    flashcards,
    reviewEvents,
    settings,
    currentUser,
    guestMode,
    isOnline,
    syncStatus,
    signOutUser,
    setAuthModalTab,
    setAuthModalOpen,
    setShortcutsModalOpen,
    setSelectedSubjectId,
    setSelectedChapterId,
    setSelectedExamId,
    setSelectedNoteId,
    setSelectedDeckId,
    setSelectedQuizId,
    setSelectedMaterialId,
  } = useApp();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(NAV_GROUPS_OPEN_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore storage failure
    }
    return { Workspace: true, Academics: true, Learning: true, Progress: true };
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(NAV_GROUPS_OPEN_KEY, JSON.stringify(openGroups));
    } catch {
      // ignore
    }
  }, [openGroups]);

  const toggleGroup = (title: string) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !(prev[title] ?? true) }));
  };

  const todayMinutes = getTodayFocusMinutes(sessions);
  const goalMinutes = settings.dailyGoalMinutes || 120;
  const goalProgress = Math.min(100, Math.round((todayMinutes / goalMinutes) * 100));
  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const pendingAssignmentsCount = assignments.filter((a) => a.status !== 'submitted').length;
  const todayKey = formatDateKey(new Date());
  const upcomingExamsCount = exams.filter((e) => e.examDate >= todayKey).length;
  const dueRevisionCount = getDailyRevisionQueue(flashcards, reviewEvents).totalDueCount;

  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Workspace',
      items: [
        { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard, shortcut: 'D' },
        { id: 'timer', label: 'Focus Timer', mobileLabel: 'Focus', icon: Timer, shortcut: 'S' },
        {
          id: 'tasks',
          label: 'My Tasks',
          mobileLabel: 'Tasks',
          icon: CheckSquare,
          shortcut: 'T',
          badge: pendingTasksCount > 0 ? pendingTasksCount : undefined,
        },
        { id: 'planner', label: 'Study Planner', mobileLabel: 'Planner', icon: CalendarDays, shortcut: 'P' },
      ],
    },
    {
      title: 'Academics',
      items: [
        { id: 'subjects', label: 'Subjects', mobileLabel: 'Subjects', icon: BookOpen, shortcut: 'B' },
        { id: 'syllabus', label: 'Syllabus', mobileLabel: 'Syllabus', icon: ListChecks, shortcut: 'Y' },
        {
          id: 'assignments',
          label: 'Assignments',
          mobileLabel: 'Assign.',
          icon: FileText,
          shortcut: 'G',
          badge: pendingAssignmentsCount > 0 ? pendingAssignmentsCount : undefined,
        },
        { id: 'timetable', label: 'Timetable', mobileLabel: 'Schedule', icon: CalendarClock, shortcut: 'M' },
        {
          id: 'exams',
          label: 'Exams',
          mobileLabel: 'Exams',
          icon: GraduationCap,
          shortcut: 'E',
          badge: upcomingExamsCount > 0 ? upcomingExamsCount : undefined,
        },
      ],
    },
    {
      title: 'Learning',
      items: [
        { id: 'notes', label: 'Notes', mobileLabel: 'Notes', icon: StickyNote, shortcut: 'O' },
        {
          id: 'flashcards',
          label: 'Flashcards',
          mobileLabel: 'Cards',
          icon: Layers,
          shortcut: 'C',
          badge: dueRevisionCount > 0 ? dueRevisionCount : undefined,
        },
        { id: 'quizzes', label: 'Quizzes', mobileLabel: 'Quizzes', icon: HelpCircle, shortcut: 'Q' },
        { id: 'materials', label: 'Study Materials', mobileLabel: 'Library', icon: FolderOpen, shortcut: 'L' },
      ],
    },
    {
      title: 'Progress',
      items: [
        { id: 'analytics', label: 'Analytics', mobileLabel: 'Stats', icon: BarChart3, shortcut: 'A' },
        { id: 'history', label: 'Study History', mobileLabel: 'History', icon: History, shortcut: 'H' },
        { id: 'review', label: 'Weekly Review', mobileLabel: 'Review', icon: ClipboardCheck, shortcut: 'W' },
        { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings, shortcut: ',' },
      ],
    },
  ];

  const mobilePrimary: NavItem[] = [
    navGroups[0].items[0], // Dashboard
    navGroups[0].items[1], // Focus Timer
    navGroups[0].items[2], // Tasks
    navGroups[1].items[0], // Subjects
  ];

  const handleNavigate = (tab: ActiveTab) => {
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
  };

  const displayName =
    currentUser?.displayName || settings.studentName || currentUser?.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'FF';

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A] shrink-0 h-screen sticky top-0 z-30 select-none transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-60'
        }`}
      >
        {/* Brand & Collapse Toggle */}
        <div
          className={`h-14 px-3.5 flex items-center border-b border-neutral-200 dark:border-neutral-800 shrink-0 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <button
              onClick={() => handleNavigate('dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <div className="w-7 h-7 rounded-md bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center text-xs font-bold tracking-tight shrink-0">
                FF
              </div>
              <span className="font-semibold text-sm tracking-tight text-neutral-950 dark:text-white truncate">
                FocusForge
              </span>
            </button>
          )}

          <button
            onClick={() => setCollapsed((prev) => !prev)}
            className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="p-2.5 space-y-4 flex-1 overflow-y-auto" aria-label="Primary navigation">
          {navGroups.map((group) => {
            const isOpen = openGroups[group.title] ?? true;
            return (
              <div key={group.title} className="space-y-1">
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.title)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors"
                  >
                    <span>{group.title}</span>
                    {isOpen ? (
                      <ChevronDown className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3 h-3" />
                    )}
                  </button>
                )}

                {(collapsed || isOpen) && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => handleNavigate(item.id)}
                          title={collapsed ? `${item.label} (${item.shortcut})` : undefined}
                          aria-label={item.label}
                          aria-current={isActive ? 'page' : undefined}
                          className={`w-full flex items-center rounded-md text-xs transition-colors ${
                            collapsed ? 'justify-center px-2 py-2.5 relative' : 'justify-between px-2.5 py-2'
                          } ${
                            isActive
                              ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium'
                          }`}
                        >
                          <div className={`flex items-center min-w-0 ${collapsed ? '' : 'gap-2.5'}`}>
                            <Icon className="w-4 h-4 shrink-0" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </div>

                          {!collapsed && (
                            <div className="flex items-center gap-2 shrink-0">
                              {item.badge !== undefined && (
                                <span
                                  className={`text-[11px] font-mono tabular-nums ${
                                    isActive ? 'text-neutral-300 dark:text-neutral-700' : 'text-neutral-500'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                              <kbd
                                className={`hidden lg:inline-block text-[10px] font-mono ${
                                  isActive ? 'text-neutral-400 dark:text-neutral-600' : 'text-neutral-400'
                                }`}
                              >
                                {item.shortcut}
                              </kbd>
                            </div>
                          )}

                          {collapsed && item.badge !== undefined && (
                            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-neutral-900 dark:bg-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Daily Goal & Profile Footer */}
        <div className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3 shrink-0">
          {!collapsed ? (
            <>
              <div className="space-y-1.5 px-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-neutral-500 font-medium">Daily Target</span>
                  <span className="font-mono tabular-nums font-semibold text-neutral-950 dark:text-white">
                    {goalProgress}%
                  </span>
                </div>
                <div className="w-full bg-neutral-200 dark:bg-neutral-800 h-1 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
                    style={{ width: `${goalProgress}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-neutral-500 font-mono tabular-nums">
                  <span>{formatMinutesReadable(todayMinutes)}</span>
                  <span>/ {formatMinutesReadable(goalMinutes)}</span>
                </div>
              </div>

              <button
                onClick={() => setShortcutsModalOpen(true)}
                className="w-full flex items-center justify-between px-1.5 py-1 text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Shortcuts</span>
                </span>
                <kbd className="text-[11px] font-mono">?</kbd>
              </button>

              {/* Profile Row */}
              <div className="pt-2.5 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleNavigate('settings')}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
                  title="Profile & Settings"
                >
                  {currentUser?.photoURL ? (
                    <img
                      src={currentUser.photoURL}
                      alt={displayName}
                      className="w-7 h-7 rounded-full object-cover border border-neutral-200 dark:border-neutral-800 shrink-0 grayscale"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-center text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate group-hover:underline underline-offset-2">
                      {displayName}
                    </div>
                    <div className="text-[10px] text-neutral-500 truncate">
                      {currentUser
                        ? isOnline
                          ? syncStatus === 'syncing'
                            ? 'Syncing...'
                            : currentUser.email || 'Cloud synced'
                          : 'Offline mode'
                        : guestMode
                        ? 'Local guest mode'
                        : 'Not signed in'}
                    </div>
                  </div>
                </button>

                {currentUser ? (
                  <button
                    onClick={signOutUser}
                    title="Sign out"
                    aria-label="Sign out"
                    className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setAuthModalTab('login');
                      setAuthModalOpen(true);
                    }}
                    title="Sign in"
                    aria-label="Sign in"
                    className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => setShortcutsModalOpen(true)}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="p-2 rounded-md text-neutral-500 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900"
              >
                <Keyboard className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleNavigate('settings')}
                title={`${displayName} · Settings`}
                aria-label="Profile and settings"
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-center text-[11px] font-semibold text-neutral-900 dark:text-neutral-100 overflow-hidden"
              >
                {currentUser?.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={displayName}
                    className="w-full h-full object-cover grayscale"
                  />
                ) : (
                  initials
                )}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#0A0A0A] border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-5 h-14"
        aria-label="Mobile navigation"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] transition-colors relative ${
                isActive
                  ? 'text-neutral-950 dark:text-white font-semibold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.mobileLabel}</span>
            </button>
          );
        })}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('ff:toggle-mobile-drawer'))}
          className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 transition-colors"
          aria-label="All sections"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
};
