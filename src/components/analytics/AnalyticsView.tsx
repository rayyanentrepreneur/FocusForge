import React, { useState, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  computeAnalyticsMetrics,
  formatMinutesReadable,
  getLast14DaysActivityTrend,
  getLast30DaysFocusRecords,
  getLast7DaysFocusRecords,
  getSubjectDistribution,
  getTodayFocusMinutes,
} from '../../utils/analytics';

type AnalyticsRange = 'daily' | 'weekly' | 'monthly';

export const AnalyticsView: React.FC = () => {
  const { sessions, tasks, settings, setActiveTab } = useApp();
  const [rangeView, setRangeView] = useState<AnalyticsRange>('weekly');

  const metrics = useMemo(
    () => computeAnalyticsMetrics(sessions, settings.dailyGoalMinutes),
    [sessions, settings.dailyGoalMinutes]
  );
  const weeklyRecords = useMemo(
    () => getLast7DaysFocusRecords(sessions, settings.dailyGoalMinutes),
    [sessions, settings.dailyGoalMinutes]
  );
  const monthlyRecords = useMemo(
    () => getLast30DaysFocusRecords(sessions, settings.dailyGoalMinutes),
    [sessions, settings.dailyGoalMinutes]
  );
  const activityTrend = useMemo(() => getLast14DaysActivityTrend(sessions), [sessions]);
  const subjectDistribution = useMemo(() => getSubjectDistribution(sessions), [sessions]);

  const todayMinutes = getTodayFocusMinutes(sessions);
  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const hasData = metrics.totalSessions > 0;

  const chartRecords = rangeView === 'monthly' ? monthlyRecords : weeklyRecords;

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Analytics
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Focus time, consistency trends, and category distribution computed from saved sessions.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex items-center p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
            {(['daily', 'weekly', 'monthly'] as AnalyticsRange[]).map((view) => (
              <button
                key={view}
                onClick={() => setRangeView(view)}
                className={`px-3 py-1.5 text-xs font-medium capitalize rounded transition-colors ${
                  rangeView === view
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {view}
              </button>
            ))}
          </div>

          <button
            onClick={() => setActiveTab('review')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900"
          >
            <span>Weekly Review</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!hasData ? (
        <div className="p-12 text-center border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-3">
          <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
            No completed focus sessions recorded yet
          </h2>
          <p className="text-xs text-neutral-500 max-w-md mx-auto">
            Complete a focus session to populate daily, weekly, and monthly analytics charts.
          </p>
          <button
            onClick={() => setActiveTab('timer')}
            className="px-4 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
          >
            Start Focus Session
          </button>
        </div>
      ) : (
        <>
          {/* Summary Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
            <div className="p-5">
              <div className="text-xs text-neutral-500">
                {rangeView === 'daily'
                  ? 'Daily Focus'
                  : rangeView === 'weekly'
                  ? '7-Day Focus'
                  : '30-Day Focus'}
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
                {formatMinutesReadable(
                  rangeView === 'daily'
                    ? todayMinutes
                    : rangeView === 'weekly'
                    ? metrics.thisWeekMinutes
                    : metrics.thisMonthMinutes
                )}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                Total all-time: {formatMinutesReadable(metrics.totalMinutes)}
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-neutral-500">Focus Sessions</div>
              <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
                {metrics.totalSessions}
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                {completedTasksCount} tasks completed
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-neutral-500">Average Session</div>
              <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
                {metrics.avgSessionDuration}m
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                {metrics.avgDistractionsPerSession} distractions / session
              </div>
            </div>

            <div className="p-5">
              <div className="text-xs text-neutral-500">Current Streak</div>
              <div className="text-2xl font-semibold font-mono tabular-nums mt-1">
                {metrics.currentStreak} <span className="text-xs font-normal text-neutral-500">days</span>
              </div>
              <div className="text-[11px] text-neutral-500 font-mono mt-1">
                Longest streak: {metrics.longestStreak} days
              </div>
            </div>
          </div>

          {/* Primary Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  {rangeView === 'monthly'
                    ? 'Focus Minutes (Last 30 Days)'
                    : 'Focus Minutes (Last 7 Days)'}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Daily goal threshold: {formatMinutesReadable(settings.dailyGoalMinutes)}
                </p>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRecords} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="dayLabel"
                      tick={{ fill: '#737373', fontSize: 11 }}
                      axisLine={{ stroke: '#E5E5E5' }}
                      tickLine={false}
                      interval={rangeView === 'monthly' ? 4 : 0}
                    />
                    <YAxis tick={{ fill: '#737373', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(115,115,115,0.08)' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="p-2.5 bg-neutral-950 text-white rounded-md border border-neutral-800 text-xs">
                              <div className="font-semibold">{data.date}</div>
                              <div className="font-mono mt-1">
                                {formatMinutesReadable(data.minutes)} · {data.sessionsCount} sessions
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="minutes" fill="#171717" className="dark:fill-neutral-100" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                  Category Breakdown
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Share of focus minutes across categories.
                </p>
              </div>

              {subjectDistribution.length > 0 && (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={subjectDistribution}
                          dataKey="minutes"
                          nameKey="subject"
                          cx="50%"
                          cy="50%"
                          innerRadius={44}
                          outerRadius={68}
                          paddingAngle={2}
                        >
                          {subjectDistribution.map((entry, idx) => (
                            <Cell key={`cell-${idx}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload as (typeof subjectDistribution)[0];
                              return (
                                <div className="p-2.5 bg-neutral-950 text-white rounded-md text-xs">
                                  <div className="font-semibold">{d.subject}</div>
                                  <div className="font-mono">
                                    {formatMinutesReadable(d.minutes)} ({d.percentage}%)
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {subjectDistribution.map((item) => (
                      <div key={item.subject} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-neutral-800 dark:text-neutral-200">
                            {item.subject}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-neutral-500 shrink-0 ml-2">
                          {formatMinutesReadable(item.minutes)} ({item.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 14-Day Trend */}
          <div className="p-6 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-white dark:bg-[#111111] space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                14-Day Productivity Trend
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Daily recorded minutes over the past two weeks.
              </p>
            </div>

            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#737373', fontSize: 11 }}
                    axisLine={{ stroke: '#E5E5E5' }}
                    tickLine={false}
                  />
                  <YAxis tick={{ fill: '#737373', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="p-2.5 bg-neutral-950 text-white rounded-md text-xs">
                            <div className="font-semibold">{data.fullDate}</div>
                            <div className="font-mono mt-1">
                              {formatMinutesReadable(data.minutes)} · {data.sessions} sessions
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="minutes"
                    stroke="#171717"
                    strokeWidth={2}
                    fill="#737373"
                    fillOpacity={0.14}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
