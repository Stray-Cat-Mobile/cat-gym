import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, getTodayWorkoutPlan } from '../data/sakuraData';
import {
  buildLocalMochiReply,
  validateGeminiBaseUrlCandidate,
  validateGeminiKeyCandidate,
} from './mochiShared';
import {
  buildMonthCalendar,
  buildWeeklyRhythm,
  calculateSessionProgressPercent,
  calculateTimerDashOffset,
  computeStreakDays,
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
  assert.equal(
    calculateTimerDashOffset(30, 60),
    Number((TIMER_RING_CIRCUMFERENCE * 0.5).toFixed(2))
  );
});

test('calculateSessionProgressPercent computes accurate workout bar fill', () => {
  assert.equal(calculateSessionProgressPercent(0, 4), 25);
  assert.equal(calculateSessionProgressPercent(1, 4), 50);
  assert.equal(calculateSessionProgressPercent(3, 4), 100);
});

test('filterLibraryExercises matches 16 library exercises (4 per muscle group) plus 1 warmup', () => {
  assert.equal(EXERCISES.length, 17);
  assert.equal(filterLibraryExercises(EXERCISES, 'all').length, 16);
  assert.equal(filterLibraryExercises(EXERCISES, 'lower').length, 4);
  assert.equal(filterLibraryExercises(EXERCISES, 'upper').length, 4);
  assert.equal(filterLibraryExercises(EXERCISES, 'core').length, 4);
  assert.equal(filterLibraryExercises(EXERCISES, 'stretch').length, 4);
});

test('toggleIdInList adds, removes, and enforces max length', () => {
  const added = toggleIdInList([], 'bodyweight-squat', 3);
  assert.deepEqual(added, ['bodyweight-squat']);
  const removed = toggleIdInList(added, 'bodyweight-squat', 3);
  assert.deepEqual(removed, []);
  const capped = toggleIdInList(['a', 'b', 'c'], 'd', 3);
  assert.equal(capped.length, 3);
});

test('computeStreakDays calculates consecutive days ending today or yesterday', () => {
  assert.equal(computeStreakDays([], '2026-12-11'), 0);
  assert.equal(computeStreakDays(['2026-12-11'], '2026-12-11'), 1);
  assert.equal(computeStreakDays(['2026-12-10'], '2026-12-11'), 1);
  assert.equal(
    computeStreakDays(['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-11'], '2026-12-11'),
    3
  );
  assert.equal(computeStreakDays(['2026-12-08', '2026-12-09'], '2026-12-11'), 0);
});

test('getTodayWorkoutPlan tailors workout plan to user goal and falls back safely', () => {
  const gentle = getTodayWorkoutPlan('Giữ dáng nhẹ nhàng', EXERCISES);
  assert.equal(gentle.title, 'Thân dưới nhẹ nhàng');
  assert.equal(gentle.exercises.length, 4);

  const endurance = getTodayWorkoutPlan('Tăng sức bền', EXERCISES);
  assert.equal(endurance.title, 'Toàn thân tăng sức bền');
  assert.ok(endurance.exercises.some((ex) => ex.id === 'wall-pushup'));

  const relax = getTodayWorkoutPlan('Thư giãn cơ thể', EXERCISES);
  assert.equal(relax.title, 'Giãn cơ & Thả lỏng');
  assert.ok(relax.exercises.some((ex) => ex.id === 'cat-cow'));

  const customOnly = getTodayWorkoutPlan('Tăng sức bền', EXERCISES.slice(1, 3));
  assert.equal(customOnly.exercises.length, 2);
});

test('recordCompletedWorkout starts clean from 0, increments streak once per day, and adds totals', () => {
  const initial = getInitialUserState();
  assert.equal(initial.streakDays, 0);
  assert.equal(initial.totalMinutes, 0);
  assert.equal(initial.totalSessions, 0);
  assert.deepEqual(initial.completedDates, []);

  const today = '2026-12-11';
  const afterFirst = recordCompletedWorkout(initial, {
    durationMinutes: 15,
    mood: 'Nhẹ nhàng',
    dateKey: today,
  });
  assert.equal(afterFirst.streakDays, 1);
  assert.equal(afterFirst.totalMinutes, 15);
  assert.equal(afterFirst.totalSessions, 1);
  assert.equal(afterFirst.completedDates.includes(today), true);
  assert.equal(afterFirst.completedTodayIds.length, 4);

  // Completing a second workout on the same day should not double-increment the streak
  const afterSecondSameDay = recordCompletedWorkout(afterFirst, {
    durationMinutes: 10,
    mood: 'Vừa sức',
    dateKey: today,
  });
  assert.equal(afterSecondSameDay.streakDays, 1);
  assert.equal(afterSecondSameDay.totalMinutes, 25);
  assert.equal(afterSecondSameDay.totalSessions, 2);
});

test('buildMonthCalendar aligns Dec 1, 2026 on Tuesday (1 leading blank) and marks completed days', () => {
  const cells = buildMonthCalendar(2026, 11, ['2026-12-02'], '2026-12-08', 31);
  assert.equal(cells[0].dayNumber, null);
  assert.equal(cells[1].dayNumber, 1);
  const dec2 = cells.find((c) => c.dayNumber === 2);
  const dec8 = cells.find((c) => c.dayNumber === 8);
  assert.equal(dec2?.isCompleted, true);
  assert.equal(dec8?.isToday, true);
  assert.equal(dec8?.isCompleted, false);
});

test('buildWeeklyRhythm computes real Mon-Sun week around todayDateKey', () => {
  // 2026-12-11 is a Friday -> Mon is 2026-12-07, Sun is 2026-12-13
  const strip = buildWeeklyRhythm(['2026-12-07', '2026-12-09'], '2026-12-11');
  assert.equal(strip.length, 7);
  assert.equal(strip[0].label, 'T2');
  assert.equal(strip[0].dateKey, '2026-12-07');
  assert.equal(strip[0].dayNumberLabel, '7');
  assert.equal(strip[0].status, 'completed');
  assert.equal(strip[2].dateKey, '2026-12-09');
  assert.equal(strip[2].status, 'completed');
  assert.equal(strip[4].dateKey, '2026-12-11');
  assert.equal(strip[4].dayNumberLabel, '11');
  assert.equal(strip[4].status, 'today');
  assert.equal(strip[5].status, 'upcoming');
  assert.equal(strip[6].dateKey, '2026-12-13');
  assert.equal(strip[6].dayNumberLabel, '13');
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
  assert.equal(validateUserProfilePayload(validProfile, 'other_user').valid, false);
  assert.equal(
    validateUserProfilePayload({ ...validProfile, isAdmin: true }, 'user_abc123').valid,
    false
  );
  assert.equal(
    validateUserProfilePayload({ ...validProfile, displayName: 'x'.repeat(100) }, 'user_abc123')
      .valid,
    false
  );
  assert.equal(
    validateUserProfilePayload(
      { ...validProfile, favoriteExerciseIds: Array.from({ length: 31 }, (_, i) => `ex_${i}`) },
      'user_abc123'
    ).valid,
    false
  );
  assert.equal(
    validateUserProfilePayload({ ...validProfile, favoriteExerciseIds: [123] }, 'user_abc123')
      .valid,
    false
  );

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
  assert.equal(
    validateWorkoutSessionPayload(validSession, 'user_abc123', 'bad$id/..').valid,
    false
  );
  assert.equal(
    validateWorkoutSessionPayload(
      { ...validSession, completedExercises: 5, totalExercises: 4 },
      'user_abc123',
      'sess_02'
    ).valid,
    false
  );
});

test('mochiShared validators reject placeholders and buildLocalMochiReply formats contextual guidance', () => {
  assert.equal(validateGeminiKeyCandidate('MY_GEMINI_API_KEY'), null);
  assert.equal(validateGeminiKeyCandidate('short'), null);
  assert.equal(
    validateGeminiKeyCandidate('AIzaSyD-TestValidGeminiKey123456'),
    'AIzaSyD-TestValidGeminiKey123456'
  );

  assert.equal(validateGeminiBaseUrlCandidate('https://example.com/v1'), null);
  assert.equal(validateGeminiBaseUrlCandidate('ftp://proxy.local'), null);
  assert.equal(
    validateGeminiBaseUrlCandidate('https://proxy.sakuragym.dev/'),
    'https://proxy.sakuragym.dev'
  );

  const userState = getInitialUserState();
  const reply = buildLocalMochiReply('Sửa tư thế Squat giúp mình', {
    userState,
    exercises: EXERCISES,
    recentSessions: [],
  });
  assert.match(reply, /Squat/i);
  assert.match(reply, new RegExp(userState.displayName));
});
