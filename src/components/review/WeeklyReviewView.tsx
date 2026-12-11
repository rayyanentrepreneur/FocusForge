import React, { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatMinutesReadable, getWeeklyReviewStats } from '../../utils/analytics';

export const WeeklyReviewView: React.FC = () => {
  const { sessions, tasks, settings, updateSettings } = useApp();
  const { showToast } = useToast();

  const weeklyGoalMinutes = settings.weeklyGoalMinutes || 600;
  const [nextWeekTarget, setNextWeekTarget] = useState<string>(String(weeklyGoalMinutes));
  const [targetError, setTargetError] = useState<string>('');

  useEffect(() => {
    setNextWeekTarget(String(weeklyGoalMinutes));
  }, [weeklyGoalMinutes]);

  const review = useMemo(
    () => getWeeklyReviewStats(sessions, tasks, weeklyGoalMinutes),
    [sessions, tasks, weeklyGoalMinutes]
  );

  const deltaMinutes = review.totalWeekMinutes - review.prevWeekMinutes;

  const parsedTarget = Number(nextWeekTarget);
  const displayTargetMinutes =
    Number.isFinite(parsedTarget) && parsedTarget > 0 ? Math.round(parsedTarget) : weeklyGoalMinutes;

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedTarget) || parsedTarget < 30 || parsedTarget > 5040) {
      setTargetError('Enter a weekly target between 30 and 5040 minutes.');
      return;
    }
    const clean = Math.round(parsedTarget);
    setTargetError('');
    updateSettings({ weeklyGoalMinutes: clean });
    showToast({
      title: 'Weekly focus target updated',
      description: formatMinutesReadable(clean),
      variant: 'success',
    });
  };

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-6xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <p className="text-xs font-mono text-neutral-500 uppercase tracking-wider mb-1">
            Week starting {review.weekStartKey}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Weekly Review
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Review real recorded study output for the current week and set next week&apos;s target.
          </p>
        </div>
      </div>

      {/* Key Weekly Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        <div className="p-5">
          <div className="text-xs text-neutral-500">Week Focus Time</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {formatMinutesReadable(review.totalWeekMinutes)}
          </div>
          <div className="text-[11px] font-mono text-neutral-500 mt-1">
            {deltaMinutes >= 0 ? `+${formatMinutesReadable(deltaMinutes)}` : `-${formatMinutesReadable(Math.abs(deltaMinutes))}`} vs last week
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-neutral-500">Tasks Completed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {review.tasksCompletedThisWeek}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-neutral-500">Sessions Completed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {review.totalWeekSessions}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-neutral-500">Avg Daily Focus</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {formatMinutesReadable(review.avgDailyMinutes)}
          </div>
        </div>

        <div className="p-5 col-span-2 sm:col-span-1">
          <div className="text-xs text-neutral-500">Most Productive Day</div>
          <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
            {review.mostProductiveDay ? review.mostProductiveDay.dayName : '—'}
          </div>
          {review.mostProductiveDay && (
            <div className="text-[11px] font-mono text-neutral-500 mt-1">
              {formatMinutesReadable(review.mostProductiveDay.minutes)}
            </div>
          )}
        </div>
      </div>

      {/* Weekly Goal Progress + Next Week Target */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Weekly Goal Progress
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                {formatMinutesReadable(review.totalWeekMinutes)} of {formatMinutesReadable(weeklyGoalMinutes)} weekly target
              </p>
            </div>
            <span className="text-lg font-mono font-semibold">{review.weeklyGoalProgress}%</span>
          </div>

          <div className="w-full h-2 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-neutral-950 dark:bg-white transition-all duration-300"
              style={{ width: `${review.weeklyGoalProgress}%` }}
            />
          </div>

          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={review.dayBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis
                  dataKey="dayName"
                  tick={{ fill: '#737373', fontSize: 11 }}
                  axisLine={{ stroke: '#E5E5E5' }}
                  tickLine={false}
                />
                <YAxis tick={{ fill: '#737373', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(115,115,115,0.08)' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="p-2.5 bg-neutral-950 text-white rounded-md text-xs">
                          <div className="font-semibold">{d.dayName} · {d.date}</div>
                          <div className="font-mono mt-1">
                            {formatMinutesReadable(d.minutes)} · {d.sessionsCount} sessions
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="minutes" fill="#171717" className="dark:fill-neutral-100" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Set Next Week's Target */}
          <form
            onSubmit={handleSaveTarget}
            className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50 dark:bg-[#111111] space-y-4"
          >
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Set Weekly Focus Target
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Adjust your weekly goal for the remainder of this week and next week.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Target Minutes per Week ({formatMinutesReadable(displayTargetMinutes)})
              </label>
              <input
                type="number"
                min={30}
                max={5040}
                step={30}
                value={nextWeekTarget}
                onChange={(e) => {
                  setNextWeekTarget(e.target.value);
                  if (targetError) setTargetError('');
                }}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 rounded-md"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[300, 600, 900, 1200, 1500].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setNextWeekTarget(String(preset));
                    if (targetError) setTargetError('');
                  }}
                  className={`px-2.5 py-1 text-xs font-mono rounded border ${
                    displayTargetMinutes === preset
                      ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                      : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950'
                  }`}
                >
                  {formatMinutesReadable(preset)}
                </button>
              ))}
            </div>

            {targetError && (
              <p className="text-xs text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-3 py-2 rounded-md">
                {targetError}
              </p>
            )}

            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
              >
                Save Weekly Target
              </button>
            </div>
          </form>

          {/* Daily Breakdown List */}
          <div className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3">
            <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Day-by-Day Log
            </h2>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
              {review.dayBreakdown.map((d) => (
                <div key={d.date} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">
                    {d.dayName} <span className="text-neutral-400 font-mono">· {d.date}</span>
                  </span>
                  <span className="font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                    {formatMinutesReadable(d.minutes)} ({d.sessionsCount})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
