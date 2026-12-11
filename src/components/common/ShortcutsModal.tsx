import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ShortcutsModal: React.FC = () => {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useApp();

  if (!shortcutsModalOpen) return null;

  const shortcutSections = [
    {
      title: 'Navigation',
      items: [
        { key: 'D', label: 'Dashboard' },
        { key: 'T', label: 'My Tasks' },
        { key: 'P', label: 'Study Planner' },
        { key: 'S', label: 'Focus Timer (Start or Toggle)' },
        { key: 'B', label: 'Subjects' },
        { key: 'Y', label: 'Syllabus Tracker' },
        { key: 'G', label: 'Assignments' },
        { key: 'M', label: 'Class Timetable' },
        { key: 'E', label: 'Exam Planner' },
        { key: 'O', label: 'Notes' },
        { key: 'C', label: 'Flashcards' },
        { key: 'Q', label: 'Quizzes' },
        { key: 'L', label: 'Study Materials' },
        { key: 'A', label: 'Analytics' },
        { key: 'W', label: 'Weekly Review' },
        { key: 'H', label: 'Study History' },
        { key: ',', label: 'Settings' },
      ],
    },
    {
      title: 'Workspace Actions',
      items: [
        { key: 'N', label: 'Create new task' },
        { key: '/ or Cmd+K', label: 'Open global search' },
        { key: 'F', label: 'Toggle full-screen Focus Mode' },
        { key: '?', label: 'Open or close shortcuts guide' },
        { key: 'Esc', label: 'Exit Focus Mode or close dialogs' },
      ],
    },
    {
      title: 'Timer Controls',
      items: [
        { key: 'Space', label: 'Start, Pause, or Resume timer (when on Timer view)' },
        { key: 'R', label: 'Reset active timer (when on Timer view)' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={() => setShortcutsModalOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#111111] rounded-lg border border-neutral-200 dark:border-neutral-800 shadow-xl overflow-hidden animate-ff-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-neutral-500">
                Single-key navigation and focus controls.
              </p>
            </div>
          </div>
          <button
            onClick={() => setShortcutsModalOpen(false)}
            className="p-1.5 text-neutral-400 hover:text-neutral-900 dark:hover:text-white"
            aria-label="Close shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {shortcutSections.map((sec) => (
            <div key={sec.title} className="space-y-2">
              <h3 className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider">
                {sec.title}
              </h3>
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80 border border-neutral-200 dark:border-neutral-800 rounded-md">
                {sec.items.map((item) => (
                  <div
                    key={item.key + item.label}
                    className="flex items-center justify-between py-2 px-3 text-xs"
                  >
                    <span className="text-neutral-700 dark:text-neutral-300">{item.label}</span>
                    <kbd className="px-2 py-0.5 text-[11px] font-mono rounded bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700">
                      {item.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
