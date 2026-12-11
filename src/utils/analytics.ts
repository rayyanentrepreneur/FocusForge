import { DailyFocusRecord, FocusSession, RecurrenceType, SubjectFocusStat, Task } from '../types';
import { getSubjectColor } from './storage';

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMinutesReadable(minutes: number): string {
  if (minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function getCompletedFocusSessions(sessions: FocusSession[]): FocusSession[] {
  return sessions.filter((s) => s.completed && s.mode === 'focus');
}

export function getTodayFocusMinutes(sessions: FocusSession[]): number {
  const todayKey = formatDateKey(new Date());
  return getFocusMinutesForDate(sessions, todayKey);
}

export function getFocusMinutesForDate(sessions: FocusSession[], dateKey: string): number {
  return getCompletedFocusSessions(sessions)
    .filter((s) => formatDateKey(new Date(s.startTime)) === dateKey)
    .reduce((acc, curr) => acc + curr.durationMinutes, 0);
}

export function getTodayCompletedSessionCount(sessions: FocusSession[]): number {
  const todayKey = formatDateKey(new Date());
  return getCompletedFocusSessions(sessions).filter(
    (s) => formatDateKey(new Date(s.startTime)) === todayKey
  ).length;
}

export function calculateStudyStreak(sessions: FocusSession[]): {
  currentStreak: number;
  longestStreak: number;
} {
  const focusSessions = getCompletedFocusSessions(sessions);
  if (focusSessions.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const activeDates = new Set<string>();
  focusSessions.forEach((s) => {
    activeDates.add(formatDateKey(new Date(s.startTime)));
  });

  const sortedDates = Array.from(activeDates).sort();
  if (sortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 0;
  let tempStreak = 0;
  let prevDate: Date | null = null;

  for (const dateStr of sortedDates) {
    const curDate = new Date(dateStr + 'T00:00:00');
    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
      tempStreak = diffDays === 1 ? tempStreak + 1 : 1;
    }
    if (tempStreak > longestStreak) longestStreak = tempStreak;
    prevDate = curDate;
  }

  const today = new Date();
  const todayKey = formatDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday);

  let currentStreak = 0;
  if (activeDates.has(todayKey) || activeDates.has(yesterdayKey)) {
    let checkDate = activeDates.has(todayKey) ? today : yesterday;
    while (activeDates.has(formatDateKey(checkDate))) {
      currentStreak += 1;
      checkDate = new Date(checkDate);
      checkDate.setDate(checkDate.getDate() - 1);
    }
  }

  return { currentStreak, longestStreak: Math.max(longestStreak, currentStreak) };
}

export function getLast7DaysFocusRecords(
  sessions: FocusSession[],
  dailyGoalMinutes: number
): DailyFocusRecord[] {
  const records: DailyFocusRecord[] = [];
  const focusSessions = getCompletedFocusSessions(sessions);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = formatDateKey(d);
    const dayLabel = i === 0 ? 'Today' : dayNames[d.getDay()];

    const daySessions = focusSessions.filter(
      (s) => formatDateKey(new Date(s.startTime)) === dateKey
    );
    const minutes = daySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
    const distractionsCount = daySessions.reduce(
      (acc, curr) => acc + (curr.distractions?.length || 0),
      0
    );

    records.push({
      date: dateKey,
      dayLabel,
      minutes,
      sessionsCount: daySessions.length,
      distractionsCount,
      goalMet: minutes >= dailyGoalMinutes,
    });
  }

  return records;
}

export function getLast30DaysFocusRecords(
  sessions: FocusSession[],
  dailyGoalMinutes: number
): DailyFocusRecord[] {
  const records: DailyFocusRecord[] = [];
  const focusSessions = getCompletedFocusSessions(sessions);

  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = formatDateKey(d);
    const dayLabel = `${d.getMonth() + 1}/${d.getDate()}`;

    const daySessions = focusSessions.filter(
      (s) => formatDateKey(new Date(s.startTime)) === dateKey
    );
    const minutes = daySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
    const distractionsCount = daySessions.reduce(
      (acc, curr) => acc + (curr.distractions?.length || 0),
      0
    );

    records.push({
      date: dateKey,
      dayLabel,
      minutes,
      sessionsCount: daySessions.length,
      distractionsCount,
      goalMet: minutes >= dailyGoalMinutes,
    });
  }

  return records;
}

export function getLast14DaysActivityTrend(sessions: FocusSession[]) {
  const result = [];
  const focusSessions = getCompletedFocusSessions(sessions);

  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = formatDateKey(d);
    const daySessions = focusSessions.filter(
      (s) => formatDateKey(new Date(s.startTime)) === dateKey
    );
    const minutes = daySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
    const distractions = daySessions.reduce(
      (acc, curr) => acc + (curr.distractions?.length || 0),
      0
    );

    result.push({
      date: `${d.getMonth() + 1}/${d.getDate()}`,
      fullDate: dateKey,
      minutes,
      sessions: daySessions.length,
      distractions,
    });
  }

  return result;
}

export function getSubjectDistribution(sessions: FocusSession[]): SubjectFocusStat[] {
  const focusSessions = getCompletedFocusSessions(sessions);
  if (focusSessions.length === 0) return [];

  const subjectMap = new Map<string, { minutes: number; sessionsCount: number }>();
  let totalMinutes = 0;

  focusSessions.forEach((s) => {
    const subj = s.subject || 'General Study';
    const curr = subjectMap.get(subj) || { minutes: 0, sessionsCount: 0 };
    curr.minutes += s.durationMinutes;
    curr.sessionsCount += 1;
    subjectMap.set(subj, curr);
    totalMinutes += s.durationMinutes;
  });

  const stats: SubjectFocusStat[] = [];
  subjectMap.forEach((val, subject) => {
    stats.push({
      subject,
      minutes: val.minutes,
      sessionsCount: val.sessionsCount,
      percentage: totalMinutes > 0 ? Math.round((val.minutes / totalMinutes) * 100) : 0,
      color: getSubjectColor(subject),
    });
  });

  return stats.sort((a, b) => b.minutes - a.minutes);
}

export function computeAnalyticsMetrics(sessions: FocusSession[], dailyGoalMinutes: number) {
  const focusSessions = getCompletedFocusSessions(sessions);
  const totalSessions = focusSessions.length;
  const totalMinutes = focusSessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  const totalDistractions = focusSessions.reduce(
    (acc, curr) => acc + (curr.distractions?.length || 0),
    0
  );

  const avgSessionDuration = totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0;
  const avgDistractionsPerSession =
    totalSessions > 0 ? Number((totalDistractions / totalSessions).toFixed(1)) : 0;

  const { currentStreak, longestStreak } = calculateStudyStreak(sessions);

  let goalDaysMet = 0;
  let activeOrPastDays = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = formatDateKey(d);
    const dayMinutes = focusSessions
      .filter((s) => formatDateKey(new Date(s.startTime)) === dateKey)
      .reduce((acc, curr) => acc + curr.durationMinutes, 0);

    if (dayMinutes > 0) {
      activeOrPastDays++;
      if (dayMinutes >= dailyGoalMinutes) goalDaysMet++;
    }
  }

  const goalCompletionRate =
    activeOrPastDays > 0 ? Math.round((goalDaysMet / activeOrPastDays) * 100) : 0;

  const now = new Date();
  let thisWeekMinutes = 0;
  let lastWeekMinutes = 0;
  let thisMonthMinutes = 0;

  focusSessions.forEach((s) => {
    const sessionDate = new Date(s.startTime);
    const diffDays = (now.getTime() - sessionDate.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays >= 0 && diffDays < 7) thisWeekMinutes += s.durationMinutes;
    else if (diffDays >= 7 && diffDays < 14) lastWeekMinutes += s.durationMinutes;
    if (diffDays >= 0 && diffDays < 30) thisMonthMinutes += s.durationMinutes;
  });

  let weekChangePercent: number | null = null;
  if (lastWeekMinutes > 0) {
    weekChangePercent = Math.round(((thisWeekMinutes - lastWeekMinutes) / lastWeekMinutes) * 100);
  }

  return {
    totalSessions,
    totalMinutes,
    totalDistractions,
    avgSessionDuration,
    avgDistractionsPerSession,
    currentStreak,
    longestStreak,
    goalCompletionRate,
    thisWeekMinutes,
    lastWeekMinutes,
    thisMonthMinutes,
    weekChangePercent,
  };
}

export function getWeeklyReviewStats(
  sessions: FocusSession[],
  tasks: Task[],
  weeklyGoalMinutes: number
) {
  const focusSessions = getCompletedFocusSessions(sessions);
  const now = new Date();

  // Start of current calendar week (Monday)
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - diffToMonday);
  weekStart.setHours(0, 0, 0, 0);

  const prevWeekStart = new Date(weekStart);
  prevWeekStart.setDate(weekStart.getDate() - 7);

  const dayBreakdown: { date: string; dayName: string; minutes: number; sessionsCount: number }[] = [];
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let totalWeekMinutes = 0;
  let totalWeekSessions = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    const key = formatDateKey(d);

    const daySessions = focusSessions.filter((s) => formatDateKey(new Date(s.startTime)) === key);
    const minutes = daySessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    totalWeekMinutes += minutes;
    totalWeekSessions += daySessions.length;

    dayBreakdown.push({
      date: key,
      dayName: dayLabels[i],
      minutes,
      sessionsCount: daySessions.length,
    });
  }

  const prevWeekMinutes = focusSessions
    .filter((s) => {
      const t = new Date(s.startTime).getTime();
      return t >= prevWeekStart.getTime() && t < weekStart.getTime();
    })
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const tasksCompletedThisWeek = tasks.filter((t) => {
    if (!t.completed || !t.completedAt) return false;
    return new Date(t.completedAt).getTime() >= weekStart.getTime();
  }).length;

  const mostProductiveDay = dayBreakdown.reduce(
    (best, cur) => (cur.minutes > best.minutes ? cur : best),
    dayBreakdown[0]
  );

  const daysElapsed = diffToMonday + 1;
  const avgDailyMinutes = Math.round(totalWeekMinutes / daysElapsed);
  const weeklyGoalProgress =
    weeklyGoalMinutes > 0 ? Math.min(100, Math.round((totalWeekMinutes / weeklyGoalMinutes) * 100)) : 0;

  return {
    weekStartKey: formatDateKey(weekStart),
    totalWeekMinutes,
    prevWeekMinutes,
    totalWeekSessions,
    tasksCompletedThisWeek,
    mostProductiveDay: mostProductiveDay.minutes > 0 ? mostProductiveDay : null,
    avgDailyMinutes,
    weeklyGoalProgress,
    dayBreakdown,
  };
}

export function generateRealInsights(
  sessions: FocusSession[],
  tasks: Task[],
  dailyGoalMinutes: number
): string[] {
  const focusSessions = getCompletedFocusSessions(sessions);
  const insights: string[] = [];

  const todayKey = formatDateKey(new Date());
  const todaySessions = focusSessions.filter(
    (s) => formatDateKey(new Date(s.startTime)) === todayKey
  );
  const todayMinutes = todaySessions.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  const todayDistractions = todaySessions.reduce(
    (acc, curr) => acc + (curr.distractions?.length || 0),
    0
  );

  const { currentStreak } = calculateStudyStreak(sessions);

  if (currentStreak >= 3) {
    insights.push(`${currentStreak}-day study streak active. Maintain consistency today.`);
  } else if (currentStreak > 0) {
    insights.push(`Active ${currentStreak}-day streak. Complete one session today to extend it.`);
  } else {
    insights.push('Complete a focus session today to begin a new study streak.');
  }

  if (todayMinutes >= dailyGoalMinutes) {
    insights.push(`Daily target met: ${formatMinutesReadable(todayMinutes)} focused today.`);
  } else if (todayMinutes > 0) {
    const remaining = dailyGoalMinutes - todayMinutes;
    insights.push(`${formatMinutesReadable(remaining)} remaining to reach today's target.`);
  }

  if (todaySessions.length >= 2 && todayDistractions === 0) {
    insights.push('Zero distractions logged across today’s sessions.');
  } else if (todayDistractions > 0 && todaySessions.length > 0) {
    insights.push(
      `${todayDistractions} distraction${todayDistractions > 1 ? 's' : ''} logged today.`
    );
  }

  const subjects = getSubjectDistribution(sessions);
  if (subjects.length > 0) {
    const topSubject = subjects[0];
    insights.push(
      `Primary focus area: ${topSubject.subject} (${formatMinutesReadable(topSubject.minutes)}).`
    );
  }

  const pendingHigh = tasks.filter((t) => !t.completed && t.priority === 'high');
  if (pendingHigh.length > 0) {
    insights.push(
      `${pendingHigh.length} high-priority task${pendingHigh.length > 1 ? 's' : ''} pending.`
    );
  }

  return insights.slice(0, 3);
}

export function getNextRecurringDate(
  currentDateStr: string | undefined,
  recurrence: RecurrenceType | undefined
): string | undefined {
  if (!recurrence || recurrence === 'none') return undefined;
  const base = currentDateStr ? new Date(currentDateStr + 'T12:00:00') : new Date();
  if (recurrence === 'daily') {
    base.setDate(base.getDate() + 1);
  } else if (recurrence === 'weekdays') {
    const day = base.getDay();
    const add = day === 5 ? 3 : day === 6 ? 2 : 1;
    base.setDate(base.getDate() + add);
  } else if (recurrence === 'weekly') {
    base.setDate(base.getDate() + 7);
  }
  return formatDateKey(base);
}
