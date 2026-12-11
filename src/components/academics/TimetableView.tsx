import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { DayOfWeek, TimetableEntry } from '../../types';
import {
  DAYS_OF_WEEK,
  detectTimetableOverlaps,
  formatTimeRange,
  getClassesForDate,
  getCurrentAndNextClass,
  getDayOfWeekFromDate,
  timeStringToMinutes,
} from '../../utils/academic';
import { formatDateKey } from '../../utils/analytics';
import { ConfirmDialog } from '../common/ConfirmDialog';

function getMondayOfWeek(date: Date, weekOffset: number): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const jsDay = copy.getDay();
  const diffToMon = jsDay === 0 ? -6 : 1 - jsDay;
  copy.setDate(copy.getDate() + diffToMon + weekOffset * 7);
  return copy;
}

export const TimetableView: React.FC = () => {
  const {
    timetable,
    subjectRecords,
    addTimetableEntry,
    updateTimetableEntry,
    deleteTimetableEntry,
    addSubjectRecord,
    openSubjectDetail,
  } = useApp();
  const { showToast } = useToast();

  const [now, setNow] = useState<Date>(() => new Date());
  const [weekOffset, setWeekOffset] = useState(0);
  const [mobileDay, setMobileDay] = useState<DayOfWeek>(() => getDayOfWeekFromDate(new Date()));

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<TimetableEntry | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [addingSubject, setAddingSubject] = useState(false);
  const [teacherName, setTeacherName] = useState('');
  const [location, setLocation] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>('monday');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [recurring, setRecurring] = useState(true);
  const [specificDate, setSpecificDate] = useState(formatDateKey(new Date()));
  const [notes, setNotes] = useState('');
  const [allowOverlap, setAllowOverlap] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalOpen]);

  const liveStatus = useMemo(() => getCurrentAndNextClass(timetable, now), [timetable, now]);
  const todayKey = formatDateKey(now);

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(now, weekOffset);
    return DAYS_OF_WEEK.map((d, idx) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + idx);
      const dateKey = formatDateKey(dt);
      const classes = getClassesForDate(dt, timetable);
      return {
        ...d,
        date: dt,
        dateKey,
        isToday: dateKey === todayKey,
        classes,
      };
    });
  }, [now, weekOffset, timetable, todayKey]);

  const weekRangeLabel = useMemo(() => {
    const start = weekDays[0].date;
    const end = weekDays[6].date;
    const fmt = (d: Date) =>
      d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return `${fmt(start)} – ${fmt(end)}`;
  }, [weekDays]);

  const openCreateModal = (defaultDay?: DayOfWeek, defaultDateKey?: string) => {
    setEditingEntry(null);
    const firstSubj = subjectRecords[0];
    setSubjectId(firstSubj?.id || '');
    setAddingSubject(subjectRecords.length === 0);
    setNewSubjectName('');
    setTeacherName(firstSubj?.teacherName || '');
    setLocation('');
    setDayOfWeek(defaultDay || 'monday');
    setStartTime('09:00');
    setEndTime('10:00');
    setRecurring(true);
    setSpecificDate(defaultDateKey || todayKey);
    setNotes('');
    setAllowOverlap(false);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setSubjectId(entry.subjectId);
    setAddingSubject(false);
    setNewSubjectName('');
    setTeacherName(entry.teacherName || '');
    setLocation(entry.location || '');
    setDayOfWeek(entry.dayOfWeek);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setRecurring(entry.recurring);
    setSpecificDate(entry.specificDate || todayKey);
    setNotes(entry.notes || '');
    setAllowOverlap(false);
    setError('');
    setModalOpen(true);
  };

  const candidateDay: DayOfWeek = useMemo(() => {
    if (!recurring && specificDate) {
      const dt = new Date(specificDate + 'T00:00:00');
      if (!Number.isNaN(dt.getTime())) return getDayOfWeekFromDate(dt);
    }
    return dayOfWeek;
  }, [recurring, specificDate, dayOfWeek]);

  const overlaps = useMemo(() => {
    if (!modalOpen) return [];
    return detectTimetableOverlaps(
      {
        id: editingEntry?.id,
        dayOfWeek: candidateDay,
        startTime,
        endTime,
        recurring,
        specificDate: recurring ? undefined : specificDate,
      },
      timetable
    );
  }, [modalOpen, editingEntry, candidateDay, startTime, endTime, recurring, specificDate, timetable]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (timeStringToMinutes(endTime) <= timeStringToMinutes(startTime)) {
      setError('End time must be after start time.');
      return;
    }

    if (overlaps.length > 0 && !allowOverlap) {
      setError('This class overlaps with an existing scheduled class. Adjust the time or confirm overlap.');
      return;
    }

    let resolvedSubjectId = subjectId;
    if (addingSubject) {
      if (!newSubjectName.trim()) {
        setError('Enter a subject name.');
        return;
      }
      const existing = subjectRecords.find(
        (s) => s.name.toLowerCase() === newSubjectName.trim().toLowerCase()
      );
      resolvedSubjectId = existing
        ? existing.id
        : addSubjectRecord({
            name: newSubjectName.trim(),
            teacherName: teacherName.trim() || undefined,
          }).id;
    }

    if (!resolvedSubjectId) {
      setError('Please select or create a subject.');
      return;
    }

    if (editingEntry) {
      updateTimetableEntry({
        ...editingEntry,
        subjectId: resolvedSubjectId,
        teacherName: teacherName.trim() || undefined,
        location: location.trim() || undefined,
        dayOfWeek: candidateDay,
        startTime,
        endTime,
        recurring,
        specificDate: recurring ? undefined : specificDate,
        notes: notes.trim() || undefined,
      });
      showToast({ title: 'Class updated', variant: 'success' });
    } else {
      addTimetableEntry({
        subjectId: resolvedSubjectId,
        teacherName: teacherName.trim() || undefined,
        location: location.trim() || undefined,
        dayOfWeek: candidateDay,
        startTime,
        endTime,
        recurring,
        specificDate: recurring ? undefined : specificDate,
        notes: notes.trim() || undefined,
      });
      showToast({ title: 'Class added to timetable', variant: 'success' });
    }

    setModalOpen(false);
  };

  const renderSubjectName = (entry: TimetableEntry) => {
    const subj = subjectRecords.find((s) => s.id === entry.subjectId);
    return subj?.name || entry.subjectName;
  };

  const activeMobileDayObj = weekDays.find((d) => d.id === mobileDay) || weekDays[0];

  return (
    <div className="p-4 sm:p-8 lg:p-10 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white">
            Class Timetable
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Weekly recurring schedule and live class status in your local timezone.
          </p>
        </div>

        <button
          onClick={() => openCreateModal()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md hover:bg-neutral-800 dark:hover:bg-neutral-200 min-h-[42px] shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Class</span>
        </button>
      </div>

      {/* Live Status Strip */}
      <section className="grid grid-cols-1 md:grid-cols-2 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y md:divide-y-0 md:divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
        <div className="p-5 space-y-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Happening Now
          </div>
          {liveStatus.currentClass ? (
            <>
              <div className="text-base font-semibold text-neutral-950 dark:text-white">
                {renderSubjectName(liveStatus.currentClass)}
              </div>
              <div className="text-xs text-neutral-500 font-mono tabular-nums">
                {formatTimeRange(liveStatus.currentClass.startTime, liveStatus.currentClass.endTime)}
                {liveStatus.currentClass.location ? ` · ${liveStatus.currentClass.location}` : ''}
                {liveStatus.currentClass.teacherName ? ` · ${liveStatus.currentClass.teacherName}` : ''}
              </div>
            </>
          ) : (
            <div className="text-sm text-neutral-500">No class currently in session</div>
          )}
        </div>

        <div className="p-5 space-y-1">
          <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
            Next Upcoming Class Today
          </div>
          {liveStatus.nextClass ? (
            <>
              <div className="text-base font-semibold text-neutral-950 dark:text-white">
                {renderSubjectName(liveStatus.nextClass)}
              </div>
              <div className="text-xs text-neutral-500 font-mono tabular-nums">
                {formatTimeRange(liveStatus.nextClass.startTime, liveStatus.nextClass.endTime)}
                {liveStatus.nextClass.location ? ` · ${liveStatus.nextClass.location}` : ''}
                {liveStatus.nextClass.teacherName ? ` · ${liveStatus.nextClass.teacherName}` : ''}
              </div>
            </>
          ) : (
            <div className="text-sm text-neutral-500">
              {liveStatus.todayClasses.length === 0
                ? 'No classes scheduled today'
                : 'No remaining classes today'}
            </div>
          )}
        </div>
      </section>

      {/* Week Navigation */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWeekOffset((w) => w - 1)}
            className="p-2 border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[38px] min-w-[38px] flex items-center justify-center"
            aria-label="Previous week"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWeekOffset(0)}
            className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[38px]"
          >
            This Week
          </button>
          <button
            onClick={() => setWeekOffset((w) => w + 1)}
            className="p-2 border border-neutral-200 dark:border-neutral-800 rounded-md hover:bg-neutral-50 dark:hover:bg-neutral-900 min-h-[38px] min-w-[38px] flex items-center justify-center"
            aria-label="Next week"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
          {weekRangeLabel}
        </div>
      </div>

      {/* Desktop Weekly Grid (Mon–Sun) */}
      <div className="hidden lg:grid grid-cols-7 border border-neutral-200 dark:border-neutral-800 rounded-lg divide-x divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111] overflow-hidden">
        {weekDays.map((day) => (
          <div key={day.id} className="flex flex-col min-h-[360px]">
            <div
              className={`p-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between ${
                day.isToday ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950' : ''
              }`}
            >
              <div>
                <div className="text-xs font-semibold">{day.short}</div>
                <div
                  className={`text-[11px] font-mono ${
                    day.isToday ? 'text-neutral-300 dark:text-neutral-700' : 'text-neutral-500'
                  }`}
                >
                  {day.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
              </div>
              <button
                onClick={() => openCreateModal(day.id, day.dateKey)}
                className={`p-1 rounded ${
                  day.isToday
                    ? 'hover:bg-neutral-800 dark:hover:bg-neutral-200'
                    : 'text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
                aria-label={`Add class on ${day.label}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-2.5 space-y-2.5 flex-1">
              {day.classes.length === 0 ? (
                <div className="text-[11px] text-neutral-400 py-4 text-center">No classes</div>
              ) : (
                day.classes.map((cls) => {
                  const isLive = liveStatus.currentClass?.id === cls.id && day.isToday;
                  return (
                    <div
                      key={cls.id}
                      className={`p-2.5 rounded-md border space-y-1.5 transition-colors ${
                        isLive
                          ? 'border-neutral-950 dark:border-white bg-neutral-50 dark:bg-neutral-900'
                          : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0A0A0A]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          onClick={() => openSubjectDetail(cls.subjectId)}
                          className="text-xs font-semibold text-neutral-950 dark:text-white text-left hover:underline underline-offset-4 leading-snug"
                        >
                          {renderSubjectName(cls)}
                        </button>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-neutral-600 dark:text-neutral-400">
                        {formatTimeRange(cls.startTime, cls.endTime)}
                      </div>
                      {(cls.location || cls.teacherName) && (
                        <div className="text-[11px] text-neutral-500 leading-snug">
                          {[cls.location, cls.teacherName].filter(Boolean).join(' · ')}
                        </div>
                      )}
                      {!cls.recurring && (
                        <div className="text-[10px] font-mono text-neutral-400">One-time</div>
                      )}
                      <div className="flex items-center justify-end gap-1 pt-1 border-t border-neutral-100 dark:border-neutral-800/80">
                        <button
                          onClick={() => openEditModal(cls)}
                          className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                          aria-label="Edit class"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteEntry(cls)}
                          className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
                          aria-label="Delete class"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Mobile / Tablet Day-Tab Timetable View */}
      <div className="lg:hidden space-y-4">
        <div className="grid grid-cols-7 gap-1 border border-neutral-200 dark:border-neutral-800 rounded-lg p-1 bg-neutral-100 dark:bg-neutral-900">
          {weekDays.map((day) => {
            const active = day.id === mobileDay;
            return (
              <button
                key={day.id}
                onClick={() => setMobileDay(day.id)}
                className={`py-2 px-1 rounded text-center transition-colors min-h-[44px] flex flex-col items-center justify-center ${
                  active
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-semibold'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                <span className="text-[11px]">{day.short}</span>
                <span className="text-[10px] font-mono opacity-75">{day.classes.length}</span>
              </button>
            );
          })}
        </div>

        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-[#111111]">
          <div className="p-4 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-neutral-950 dark:text-white">
                {activeMobileDayObj.label}
              </div>
              <div className="text-xs font-mono text-neutral-500">{activeMobileDayObj.dateKey}</div>
            </div>
            <button
              onClick={() => openCreateModal(activeMobileDayObj.id, activeMobileDayObj.dateKey)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </div>

          {activeMobileDayObj.classes.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No classes scheduled for {activeMobileDayObj.label}.
            </div>
          ) : (
            activeMobileDayObj.classes.map((cls) => (
              <div key={cls.id} className="p-4 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <button
                    onClick={() => openSubjectDetail(cls.subjectId)}
                    className="text-sm font-semibold text-neutral-950 dark:text-white hover:underline underline-offset-4"
                  >
                    {renderSubjectName(cls)}
                  </button>
                  <div className="text-xs font-mono tabular-nums text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatTimeRange(cls.startTime, cls.endTime)}</span>
                  </div>
                  {(cls.location || cls.teacherName) && (
                    <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{[cls.location, cls.teacherName].filter(Boolean).join(' · ')}</span>
                    </div>
                  )}
                  {cls.notes && <p className="text-xs text-neutral-500 pt-1">{cls.notes}</p>}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEditModal(cls)}
                    className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label="Edit class"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteEntry(cls)}
                    className="p-2 text-neutral-400 hover:text-neutral-950 dark:hover:text-white min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label="Delete class"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add / Edit Class Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={() => setModalOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="timetable-modal-title"
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg bg-white dark:bg-[#111111] border border-neutral-200 dark:border-neutral-800 shadow-xl animate-ff-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between sticky top-0 bg-white dark:bg-[#111111] z-10">
              <h2 id="timetable-modal-title" className="text-sm font-semibold text-neutral-950 dark:text-white">
                {editingEntry ? 'Edit Class Schedule' : 'Add Class to Timetable'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
                className="p-1 text-neutral-400 hover:text-neutral-950 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-md border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-xs">
                  {error}
                </div>
              )}

              {/* Subject */}
              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Subject
                </label>
                {!addingSubject ? (
                  <div className="flex gap-2">
                    <select
                      value={subjectId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setSubjectId(nextId);
                        const match = subjectRecords.find((s) => s.id === nextId);
                        if (match?.teacherName && !teacherName) setTeacherName(match.teacherName);
                      }}
                      className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                    >
                      {subjectRecords.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAddingSubject(true)}
                      className="px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                    >
                      + Subject
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSubjectName}
                      onChange={(e) => setNewSubjectName(e.target.value)}
                      placeholder="Subject name..."
                      maxLength={80}
                      className="flex-1 px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-950 dark:border-neutral-300 rounded-md"
                    />
                    {subjectRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAddingSubject(false)}
                        className="px-3 py-2 text-xs text-neutral-500"
                      >
                        Existing
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Recurring vs One-time */}
              <div className="grid grid-cols-2 p-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-md">
                <button
                  type="button"
                  onClick={() => setRecurring(true)}
                  className={`py-2 text-xs font-medium rounded ${
                    recurring
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                      : 'text-neutral-500'
                  }`}
                >
                  Weekly Recurring
                </button>
                <button
                  type="button"
                  onClick={() => setRecurring(false)}
                  className={`py-2 text-xs font-medium rounded ${
                    !recurring
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                      : 'text-neutral-500'
                  }`}
                >
                  Specific Date
                </button>
              </div>

              {recurring ? (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Day of Week
                  </label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as DayOfWeek)}
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Class Date
                  </label>
                  <input
                    type="date"
                    value={specificDate}
                    onChange={(e) => setSpecificDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Start Time
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    End Time
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 text-xs font-mono bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              </div>

              {overlaps.length > 0 && (
                <div className="p-3.5 rounded-md border border-neutral-400 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-900 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-neutral-900 dark:text-neutral-100">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">Schedule Overlap Detected</div>
                      <div className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                        Conflicts with:{' '}
                        {overlaps
                          .map(
                            (o) =>
                              `${renderSubjectName(o)} (${formatTimeRange(o.startTime, o.endTime)})`
                          )
                          .join(', ')}
                      </div>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowOverlap}
                      onChange={(e) => setAllowOverlap(e.target.checked)}
                    />
                    <span>Allow overlapping class at this time</span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Teacher (optional)
                  </label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="Instructor name"
                    maxLength={80}
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Location / Room (optional)
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Room 302 / Online"
                    maxLength={100}
                    className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Notes (optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Lab materials, textbook required..."
                  maxLength={1000}
                  className="w-full px-3 py-2.5 text-xs bg-white dark:bg-[#0A0A0A] border border-neutral-200 dark:border-neutral-800 rounded-md"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 rounded-md"
                >
                  {editingEntry ? 'Save Class' : 'Add Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDeleteEntry)}
        title="Remove Class?"
        description={
          confirmDeleteEntry
            ? `Remove ${renderSubjectName(confirmDeleteEntry)} (${formatTimeRange(
                confirmDeleteEntry.startTime,
                confirmDeleteEntry.endTime
              )}) from your timetable?`
            : ''
        }
        confirmLabel="Remove Class"
        onCancel={() => setConfirmDeleteEntry(null)}
        onConfirm={() => {
          if (!confirmDeleteEntry) return;
          const label = renderSubjectName(confirmDeleteEntry);
          deleteTimetableEntry(confirmDeleteEntry.id);
          setConfirmDeleteEntry(null);
          showToast({ title: 'Class removed', description: label });
        }}
      />
    </div>
  );
};
