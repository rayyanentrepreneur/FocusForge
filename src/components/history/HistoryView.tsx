import React, { useState, useMemo } from 'react';
import { Trash2 } from 'lucide-react';
import { FocusSession, HistoryFilter } from '../../types';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatMinutesReadable, formatDateKey } from '../../utils/analytics';
import { ConfirmDialog } from '../common/ConfirmDialog';

export const HistoryView: React.FC = () => {
  const { sessions, subjects, deleteSession, setActiveTab } = useApp();
  const { showToast } = useToast();

  const [dateFilter, setDateFilter] = useState<HistoryFilter>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [sessionToDelete, setSessionToDelete] = useState<FocusSession | null>(null);

  const filteredSessions = useMemo(() => {
    const now = new Date();
    const todayKey = formatDateKey(now);

    return sessions
      .filter((s) => {
        if (dateFilter === 'today') {
          if (formatDateKey(new Date(s.startTime)) !== todayKey) return false;
        } else if (dateFilter === 'week') {
          const diffDays = (now.getTime() - new Date(s.startTime).getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays > 7) return false;
        } else if (dateFilter === 'month') {
          const diffDays = (now.getTime() - new Date(s.startTime).getTime()) / (1000 * 60 * 60 * 24);
          if (diffDays > 30) return false;
        }
        if (selectedSubject !== 'all' && s.subject !== selectedSubject) return false;
        return true;
      })
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [sessions, dateFilter, selectedSubject]);

  const totalFilteredMinutes = filteredSessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  const totalFilteredSessions = filteredSessions.length;
  const avgSessionMinutes =
    totalFilteredSessions > 0 ? Math.round(totalFilteredMinutes / totalFilteredSessions) : 0;
  const totalDistractions = filteredSessions.reduce(
    (acc, curr) => acc + (curr.distractions?.length || 0),
    0
  );

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Study History
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Completed focus sessions, linked tasks, notes, and logged interruptions.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: 'week', label: '7 Days' },
                { id: 'month', label: '30 Days' },
              ] as { id: HistoryFilter; label: string }[]
            ).map((filter) => (
              <button
                key={filter.id}
                onClick={() => setDateFilter(filter.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                  dateFilter === filter.id
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="px-3 py-2 text-xs bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 rounded-md"
          >
            <option value="all">All Categories</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        <div className="p-4 sm:p-5">
          <div className="text-xs text-neutral-500">Total Study Time</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {formatMinutesReadable(totalFilteredMinutes)}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-neutral-500">Sessions</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {totalFilteredSessions}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-neutral-500">Average Length</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {avgSessionMinutes}m
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs text-neutral-500">Distractions</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {totalDistractions}
          </div>
        </div>
      </div>

      {/* Session List */}
      <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        {filteredSessions.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm font-medium text-neutral-900 dark:text-white">
              {dateFilter !== 'all' || selectedSubject !== 'all'
                ? 'No sessions match this filter'
                : 'No completed focus sessions recorded yet'}
            </p>
            <button
              onClick={() => setActiveTab('timer')}
              className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
            >
              Start Focus Session
            </button>
          </div>
        ) : (
          filteredSessions.map((session) => {
            const d = new Date(session.startTime);
            const dateStr = d.toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

            return (
              <div
                key={session.id}
                className="p-4 sm:px-5 flex items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-neutral-950 dark:text-white">
                      {session.durationMinutes} min Focus Session
                    </span>
                    {session.taskTitle && (
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">
                        · {session.taskTitle}
                      </span>
                    )}
                    {session.learningResourceTitle && (
                      <span className="text-xs text-neutral-600 dark:text-neutral-400">
                        · [{session.learningResourceType || 'study'}] {session.learningResourceTitle}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-neutral-500 flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      {session.subject}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {dateStr} at {timeStr}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {session.distractions?.length || 0} distraction
                      {(session.distractions?.length || 0) === 1 ? '' : 's'}
                    </span>
                  </div>

                  {session.notes && (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 pt-1">
                      {session.notes}
                    </p>
                  )}

                  {session.distractions && session.distractions.length > 0 && (
                    <div className="text-[11px] text-neutral-500 pt-1">
                      Distractions: {session.distractions.map((x) => x.note || 'Interruption').join(', ')}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setSessionToDelete(session)}
                  className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white shrink-0"
                  aria-label="Delete session"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(sessionToDelete)}
        title="Delete session?"
        description={
          sessionToDelete
            ? `Remove this ${sessionToDelete.durationMinutes}-minute session from your study history?`
            : ''
        }
        confirmLabel="Delete Session"
        tone="destructive"
        onCancel={() => setSessionToDelete(null)}
        onConfirm={() => {
          if (!sessionToDelete) return;
          deleteSession(sessionToDelete.id);
          setSessionToDelete(null);
          showToast({ title: 'Study session deleted' });
        }}
      />
    </div>
  );
};
