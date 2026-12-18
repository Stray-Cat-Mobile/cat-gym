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

// Defensive payload validators
const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const TIME_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const VALID_GOALS = new Set<string>([
  'Giữ dáng nhẹ nhàng',
  'Tăng sức bền',
  'Thư giãn cơ thể',
]);
const VALID_MOODS = new Set<string>(['Nhẹ nhàng', 'Vừa sức', 'Hơi mệt']);
const VALID_THEMES = new Set<string>(['light', 'dark']);

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateUserProfilePayload(
  payload: Record<string, unknown>,
  expectedUid: string
): ValidationResult {
  const requiredKeys = [
    'uid',
    'displayName',
    'goal',
    'weeklyFrequency',
    'sessionMinutes',
    'reminderEnabled',
    'reminderTime',
    'mochiTipsEnabled',
    'themeMode',
    'onboardingCompleted',
    'streakDays',
    'totalMinutes',
    'totalSessions',
    'favoriteExerciseIds',
    'completedTodayIds',
    'completedDates',
    'unreadNotificationIds',
    'createdAt',
    'updatedAt',
  ];

  const keys = Object.keys(payload);
  for (const key of requiredKeys) {
    if (!(key in payload)) {
      return { valid: false, reason: `Missing required key: ${key}` };
    }
  }
  for (const key of keys) {
    if (!requiredKeys.includes(key)) {
      return { valid: false, reason: `Unexpected shadow key: ${key}` };
    }
  }

  if (typeof payload.uid !== 'string' || !ID_REGEX.test(payload.uid) || payload.uid !== expectedUid) {
    return { valid: false, reason: 'Invalid or mismatched uid' };
  }
  if (
    typeof payload.displayName !== 'string' ||
    payload.displayName.length < 1 ||
    payload.displayName.length > 80
  ) {
    return { valid: false, reason: 'Invalid displayName' };
  }
  if (typeof payload.goal !== 'string' || !VALID_GOALS.has(payload.goal)) {
    return { valid: false, reason: 'Invalid goal' };
  }
  if (
    typeof payload.weeklyFrequency !== 'number' ||
    !Number.isInteger(payload.weeklyFrequency) ||
    payload.weeklyFrequency < 1 ||
    payload.weeklyFrequency > 7
  ) {
    return { valid: false, reason: 'Invalid weeklyFrequency' };
  }
  if (
    typeof payload.sessionMinutes !== 'number' ||
    !Number.isInteger(payload.sessionMinutes) ||
    payload.sessionMinutes < 5 ||
    payload.sessionMinutes > 120
  ) {
    return { valid: false, reason: 'Invalid sessionMinutes' };
  }
  if (
    typeof payload.reminderEnabled !== 'boolean' ||
    typeof payload.mochiTipsEnabled !== 'boolean' ||
    typeof payload.onboardingCompleted !== 'boolean'
  ) {
    return { valid: false, reason: 'Invalid boolean flag' };
  }
  if (typeof payload.reminderTime !== 'string' || !TIME_REGEX.test(payload.reminderTime)) {
    return { valid: false, reason: 'Invalid reminderTime' };
  }
  if (typeof payload.themeMode !== 'string' || !VALID_THEMES.has(payload.themeMode)) {
    return { valid: false, reason: 'Invalid themeMode' };
  }
  if (
    typeof payload.streakDays !== 'number' ||
    !Number.isInteger(payload.streakDays) ||
    payload.streakDays < 0 ||
    payload.streakDays > 3650
  ) {
    return { valid: false, reason: 'Invalid streakDays' };
  }
  if (
    typeof payload.totalMinutes !== 'number' ||
    !Number.isInteger(payload.totalMinutes) ||
    payload.totalMinutes < 0 ||
    payload.totalMinutes > 500000
  ) {
    return { valid: false, reason: 'Invalid totalMinutes' };
  }
  if (
    typeof payload.totalSessions !== 'number' ||
    !Number.isInteger(payload.totalSessions) ||
    payload.totalSessions < 0 ||
    payload.totalSessions > 10000
  ) {
    return { valid: false, reason: 'Invalid totalSessions' };
  }

  const arrayLimits: Array<[string, number]> = [
    ['favoriteExerciseIds', 30],
    ['completedTodayIds', 20],
    ['completedDates', 60],
    ['unreadNotificationIds', 20],
  ];
  for (const [field, maxLen] of arrayLimits) {
    const arr = payload[field];
    if (!Array.isArray(arr) || arr.length > maxLen) {
      return { valid: false, reason: `Array ${field} invalid or exceeds ${maxLen}` };
    }
    if (arr.some((item) => typeof item !== 'string' || item.length > 64)) {
      return { valid: false, reason: `Array ${field} contains invalid element` };
    }
  }

  return { valid: true };
}

export function validateWorkoutSessionPayload(
  payload: Record<string, unknown>,
  expectedUid: string,
  sessionId: string
): ValidationResult {
  if (!ID_REGEX.test(sessionId)) {
    return { valid: false, reason: 'Invalid sessionId' };
  }
  const requiredKeys = [
    'ownerId',
    'workoutTitle',
    'durationMinutes',
    'completedExercises',
    'totalExercises',
    'mood',
    'dateKey',
    'createdAt',
  ];
  const keys = Object.keys(payload);
  for (const key of requiredKeys) {
    if (!(key in payload)) {
      return { valid: false, reason: `Missing required key: ${key}` };
    }
  }
  for (const key of keys) {
    if (!requiredKeys.includes(key)) {
      return { valid: false, reason: `Unexpected shadow key: ${key}` };
    }
  }

  if (typeof payload.ownerId !== 'string' || !ID_REGEX.test(payload.ownerId) || payload.ownerId !== expectedUid) {
    return { valid: false, reason: 'Invalid ownerId' };
  }
  if (
    typeof payload.workoutTitle !== 'string' ||
    payload.workoutTitle.length < 1 ||
    payload.workoutTitle.length > 100
  ) {
    return { valid: false, reason: 'Invalid workoutTitle' };
  }
  if (
    typeof payload.durationMinutes !== 'number' ||
    !Number.isInteger(payload.durationMinutes) ||
    payload.durationMinutes < 1 ||
    payload.durationMinutes > 180
  ) {
    return { valid: false, reason: 'Invalid durationMinutes' };
  }
  if (
    typeof payload.completedExercises !== 'number' ||
    !Number.isInteger(payload.completedExercises) ||
    typeof payload.totalExercises !== 'number' ||
    !Number.isInteger(payload.totalExercises) ||
    payload.totalExercises < 1 ||
    payload.totalExercises > 30 ||
    payload.completedExercises < 0 ||
    payload.completedExercises > payload.totalExercises
  ) {
    return { valid: false, reason: 'Invalid exercise counts' };
  }
  if (typeof payload.mood !== 'string' || !VALID_MOODS.has(payload.mood)) {
    return { valid: false, reason: 'Invalid mood' };
  }
  if (typeof payload.dateKey !== 'string' || !DATE_REGEX.test(payload.dateKey)) {
    return { valid: false, reason: 'Invalid dateKey' };
  }

  return { valid: true };
}
