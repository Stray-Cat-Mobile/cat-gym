import {
  EXERCISES,
  getTodayDateKey,
  getTodayWorkoutPlan,
} from '../data/sakuraData';
import type {
  Exercise,
  MoodOption,
  MuscleGroupKey,
  SakuraUserState,
} from '../types/api';

export type { SakuraUserState };

export interface CalendarCell {
  dayNumber: number | null;
  dateKey: string | null;
  isCompleted: boolean;
  isToday: boolean;
}

export interface WeeklyRhythmDay {
  label: string;
  dayIndex: number;
  dateKey: string;
  status: 'completed' | 'today' | 'upcoming' | 'rest';
  dayNumberLabel: string;
}

export const TIMER_RING_CIRCUMFERENCE = 326.73;

export const CUSTOM_EXERCISE_LIMITS = {
  minNameLength: 2,
  maxNameLength: 80,
  minSets: 1,
  maxSets: 10,
  minRepsLength: 1,
  maxRepsLength: 30,
  minRestSeconds: 5,
  maxRestSeconds: 300,
  minDescriptionLength: 5,
  maxDescriptionLength: 300,
  maxMochiTipLength: 200,
} as const;

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateKeyToUtc(dateKey: string): Date {
  if (!DATE_REGEX.test(dateKey)) {
    const fallback = getTodayDateKey();
    const [fy, fm, fd] = fallback.split('-').map(Number);
    return new Date(Date.UTC(fy, fm - 1, fd));
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyToUtc(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return formatUtcDateKey(dt);
}

export function getInitialUserState(): SakuraUserState {
  return {
    displayName: 'Linh',
    goal: 'Giữ dáng nhẹ nhàng',
    weeklyFrequency: 4,
    sessionMinutes: 15,
    reminderEnabled: true,
    reminderTime: '07:30',
    mochiTipsEnabled: true,
    themeMode: 'light',
    onboardingCompleted: false,
    streakDays: 0,
    totalMinutes: 0,
    totalSessions: 0,
    favoriteExerciseIds: [],
    completedTodayIds: [],
    completedDates: [],
    unreadNotificationIds: [],
    lastWorkoutMood: 'Vừa sức',
  };
}

export function computeStreakDays(
  completedDates: string[],
  todayDateKey: string = getTodayDateKey()
): number {
  const validDates = new Set(completedDates.filter((d) => DATE_REGEX.test(d)));
  if (validDates.size === 0) return 0;

  let cursor = validDates.has(todayDateKey)
    ? todayDateKey
    : shiftDateKey(todayDateKey, -1);

  if (!validDates.has(cursor)) {
    return 0;
  }

  let streak = 0;
  while (validDates.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function calculateTimerDashOffset(
  remainingSeconds: number,
  totalDurationSeconds: number,
  circumference: number = TIMER_RING_CIRCUMFERENCE
): number {
  if (totalDurationSeconds <= 0) {
    return 0;
  }
  const clampedRemaining = Math.max(0, Math.min(remainingSeconds, totalDurationSeconds));
  const progress = (totalDurationSeconds - clampedRemaining) / totalDurationSeconds;
  return Number((circumference * progress).toFixed(2));
}

export function calculateSessionProgressPercent(
  exerciseIndexZeroBased: number,
  totalExercises: number
): number {
  if (totalExercises <= 0) return 0;
  const clamped = Math.max(0, Math.min(exerciseIndexZeroBased + 1, totalExercises));
  return Math.round((clamped / totalExercises) * 100);
}

export function filterLibraryExercises(
  exercises: Exercise[],
  group: MuscleGroupKey
): Exercise[] {
  const libraryItems = exercises.filter((ex) => ex.inLibrary);
  if (group === 'all') {
    return libraryItems;
  }
  return libraryItems.filter((ex) => ex.group === group);
}

export function getTodayWorkoutExercises(exercises: Exercise[] = EXERCISES): Exercise[] {
  return exercises.filter((ex) => ex.inTodayWorkout);
}

export function toggleIdInList(list: string[], id: string, maxItems: number = 30): string[] {
  if (list.includes(id)) {
    return list.filter((item) => item !== id);
  }
  const next = [...list, id];
  return next.slice(0, maxItems);
}

export function setIdPresence(
  list: string[],
  id: string,
  present: boolean,
  maxItems: number = 30
): string[] {
  if (present) {
    return list.includes(id) ? list : [...list, id].slice(0, maxItems);
  }
  return list.filter((item) => item !== id);
}

export function formatRelativeTimeVi(isoTimestamp: string, now: Date = new Date()): string {
  const createdMs = Date.parse(isoTimestamp);
  if (Number.isNaN(createdMs)) {
    return 'Vừa xong';
  }
  const diffMs = Math.max(0, now.getTime() - createdMs);
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return 'Vừa xong';
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;
  const d = new Date(createdMs);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function recordCompletedWorkout(
  state: SakuraUserState,
  options: {
    durationMinutes: number;
    mood: MoodOption;
    dateKey?: string;
    todayExerciseIds?: string[];
  }
): SakuraUserState {
  const dateKey = options.dateKey ?? getTodayDateKey();
  const alreadyCompletedToday = state.completedDates.includes(dateKey);
  const nextCompletedDates = alreadyCompletedToday
    ? state.completedDates
    : [...state.completedDates, dateKey].slice(-60);

  const nextStreak = computeStreakDays(nextCompletedDates, dateKey);
  const nextTotalMinutes = state.totalMinutes + Math.max(1, Math.round(options.durationMinutes));
  const nextTotalSessions = state.totalSessions + 1;

  const todayIds =
    options.todayExerciseIds ??
    getTodayWorkoutPlan(state.goal, EXERCISES).exercises.map((exercise) => exercise.id);

  return {
    ...state,
    streakDays: nextStreak,
    totalMinutes: nextTotalMinutes,
    totalSessions: nextTotalSessions,
    completedDates: nextCompletedDates,
    completedTodayIds: todayIds.slice(0, 20),
    lastWorkoutMood: options.mood,
  };
}

export function buildMonthCalendar(
  year: number,
  monthIndexZeroBased: number,
  completedDates: string[],
  todayDateKey: string = getTodayDateKey(),
  maxDayDisplay: number = 31
): CalendarCell[] {
  const firstDayJs = new Date(Date.UTC(year, monthIndexZeroBased, 1)).getUTCDay();
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const leadingBlanks = (firstDayJs + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndexZeroBased + 1, 0)).getUTCDate();
  const limitDay = Math.min(daysInMonth, maxDayDisplay);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ dayNumber: null, dateKey: null, isCompleted: false, isToday: false });
  }

  const mm = String(monthIndexZeroBased + 1).padStart(2, '0');
  for (let day = 1; day <= limitDay; day += 1) {
    const dd = String(day).padStart(2, '0');
    const dateKey = `${year}-${mm}-${dd}`;
    cells.push({
      dayNumber: day,
      dateKey,
      isCompleted: completedDates.includes(dateKey),
      isToday: dateKey === todayDateKey,
    });
  }

  return cells;
}

const WEEK_DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export function buildWeeklyRhythm(
  completedDates: string[],
  todayDateKey: string = getTodayDateKey()
): WeeklyRhythmDay[] {
  const todayUtc = parseDateKeyToUtc(todayDateKey);
  const normalizedTodayKey = formatUtcDateKey(todayUtc);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const offsetFromMonday = (todayUtc.getUTCDay() + 6) % 7;
  const mondayKey = shiftDateKey(normalizedTodayKey, -offsetFromMonday);

  return WEEK_DAY_LABELS.map((label, idx) => {
    const dateKey = shiftDateKey(mondayKey, idx);
    const dayNumber = Number(dateKey.slice(8, 10));
    const isToday = dateKey === normalizedTodayKey;
    const isRest = idx === 6;
    const done = completedDates.includes(dateKey);

    let status: WeeklyRhythmDay['status'] = 'upcoming';
    if (done) {
      status = 'completed';
    } else if (isToday) {
      status = 'today';
    } else if (isRest) {
      status = 'rest';
    }

    return {
      label,
      dayIndex: idx,
      dateKey,
      status,
      dayNumberLabel: String(dayNumber),
    };
  });
}
