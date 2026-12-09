import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, TODAY_DATE_KEY } from '../data/sakuraData';
import {
  buildMonthCalendar,
  buildWeeklyRhythm,
  calculateSessionProgressPercent,
  calculateTimerDashOffset,
  filterLibraryExercises,
  formatTimer,
  getInitialUserState,
  recordCompletedWorkout,
  TIMER_RING_CIRCUMFERENCE,
  toggleIdInList,
  validateUserProfilePayload,
  validateWorkoutSessionPayload,
} from './workoutLogic';

test('formatTimer pads minutes and seconds cleanly', () => {
  assert.equal(formatTimer(45), '00:45');
  assert.equal(formatTimer(60), '01:00');
  assert.equal(formatTimer(125), '02:05');
  assert.equal(formatTimer(-5), '00:00');
});

test('calculateTimerDashOffset scales progress linearly around the ring', () => {
  assert.equal(calculateTimerDashOffset(45, 45), 0);
  assert.equal(calculateTimerDashOffset(0, 45), TIMER_RING_CIRCUMFERENCE);
  assert.equal(calculateTimerDashOffset(30, 60), Number((TIMER_RING_CIRCUMFERENCE * 0.5).toFixed(2)));
});

test('calculateSessionProgressPercent computes accurate workout bar fill', () => {
  assert.equal(calculateSessionProgressPercent(0, 4), 25);
  assert.equal(calculateSessionProgressPercent(1, 4), 50);
  assert.equal(calculateSessionProgressPercent(3, 4), 100);
});

test('filterLibraryExercises matches Stitch library counts (7 total, 2 lower, 2 upper, 2 core, 1 stretch)', () => {
  assert.equal(filterLibraryExercises(EXERCISES, 'all').length, 7);
  assert.equal(filterLibraryExercises(EXERCISES, 'lower').length, 2);
  assert.equal(filterLibraryExercises(EXERCISES, 'upper').length, 2);
  assert.equal(filterLibraryExercises(EXERCISES, 'core').length, 2);
  assert.equal(filterLibraryExercises(EXERCISES, 'stretch').length, 1);
});

test('toggleIdInList adds, removes, and enforces max length', () => {
  const added = toggleIdInList([], 'bodyweight-squat', 3);
  assert.deepEqual(added, ['bodyweight-squat']);
  const removed = toggleIdInList(added, 'bodyweight-squat', 3);
  assert.deepEqual(removed, []);
  const capped = toggleIdInList(['a', 'b', 'c'], 'd', 3);
  assert.equal(capped.length, 3);
});

test('recordCompletedWorkout increments streak once per day and adds session totals', () => {
  const initial = getInitialUserState();
  const afterFirst = recordCompletedWorkout(initial, {
    durationMinutes: 15,
    mood: 'Nhẹ nhàng',
    dateKey: TODAY_DATE_KEY,
  });
  assert.equal(afterFirst.streakDays, 5);
  assert.equal(afterFirst.totalMinutes, 80);
  assert.equal(afterFirst.totalSessions, 6);
  assert.equal(afterFirst.completedDates.includes(TODAY_DATE_KEY), true);
  assert.equal(afterFirst.completedTodayIds.length, 4);

  // Completing a second workout on the same day should not double-increment the streak
  const afterSecondSameDay = recordCompletedWorkout(afterFirst, {
    durationMinutes: 10,
    mood: 'Vừa sức',
    dateKey: TODAY_DATE_KEY,
  });
  assert.equal(afterSecondSameDay.streakDays, 5);
  assert.equal(afterSecondSameDay.totalMinutes, 90);
  assert.equal(afterSecondSameDay.totalSessions, 7);
});

test('buildMonthCalendar aligns Dec 1, 2026 on Tuesday (1 leading blank) and marks completed days', () => {
  const initial = getInitialUserState();
  const cells = buildMonthCalendar(2026, 11, initial.completedDates, TODAY_DATE_KEY, 31);
  assert.equal(cells[0].dayNumber, null);
  assert.equal(cells[1].dayNumber, 1);
  const dec2 = cells.find((c) => c.dayNumber === 2);
  const dec8 = cells.find((c) => c.dayNumber === 8);
  assert.equal(dec2?.isCompleted, true);
  assert.equal(dec8?.isToday, true);
  assert.equal(dec8?.isCompleted, false);
});

test('buildWeeklyRhythm matches initial 7-day strip states', () => {
  const initial = getInitialUserState();
  const strip = buildWeeklyRhythm(initial.completedDates);
  assert.equal(strip.length, 7);
  assert.equal(strip[0].status, 'completed');
  assert.equal(strip[3].status, 'today');
  assert.equal(strip[6].status, 'rest');
});

test('Dirty Dozen payload validation guards reject spoofing, shadow fields, overflow, and bad types', () => {
  const validProfile = {
    uid: 'user_abc123',
    displayName: 'Linh',
    goal: 'Giữ dáng nhẹ nhàng',
    weeklyFrequency: 4,
    sessionMinutes: 15,
    reminderEnabled: true,
    reminderTime: '07:30',
    mochiTipsEnabled: true,
    themeMode: 'light',
    onboardingCompleted: true,
    streakDays: 4,
    totalMinutes: 65,
    totalSessions: 5,
    favoriteExerciseIds: ['bodyweight-squat'],
    completedTodayIds: ['warmup-joints'],
    completedDates: ['2026-12-07'],
    unreadNotificationIds: ['notif-warmup'],
    createdAt: 'serverTimestamp',
    updatedAt: 'serverTimestamp',
  };

  assert.equal(validateUserProfilePayload(validProfile, 'user_abc123').valid, true);
  // Identity spoofing
  assert.equal(validateUserProfilePayload(validProfile, 'other_user').valid, false);
  // Shadow field injection
  assert.equal(
    validateUserProfilePayload({ ...validProfile, isAdmin: true }, 'user_abc123').valid,
    false
  );
  // String overflow
  assert.equal(
    validateUserProfilePayload({ ...validProfile, displayName: 'x'.repeat(100) }, 'user_abc123')
      .valid,
    false
  );
  // Array overflow (>30)
  assert.equal(
    validateUserProfilePayload(
      { ...validProfile, favoriteExerciseIds: Array.from({ length: 31 }, (_, i) => `ex_${i}`) },
      'user_abc123'
    ).valid,
    false
  );
  // Array type poisoning
  assert.equal(
    validateUserProfilePayload({ ...validProfile, favoriteExerciseIds: [123] }, 'user_abc123')
      .valid,
    false
  );

  // WorkoutSession checks
  const validSession = {
    ownerId: 'user_abc123',
    workoutTitle: 'Thân dưới nhẹ nhàng',
    durationMinutes: 15,
    completedExercises: 4,
    totalExercises: 4,
    mood: 'Vừa sức',
    dateKey: '2026-12-08',
    createdAt: 'serverTimestamp',
  };
  assert.equal(validateWorkoutSessionPayload(validSession, 'user_abc123', 'sess_01').valid, true);
  // ID poisoning
  assert.equal(
    validateWorkoutSessionPayload(validSession, 'user_abc123', 'bad$id/..').valid,
    false
  );
  // Completed > total invariant
  assert.equal(
    validateWorkoutSessionPayload(
      { ...validSession, completedExercises: 5, totalExercises: 4 },
      'user_abc123',
      'sess_02'
    ).valid,
    false
  );
});
