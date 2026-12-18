import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_NOTIFICATIONS,
  EXERCISES,
  getTodayWorkoutPlan,
  INITIAL_CHAT_MESSAGES,
} from '../data/sakuraData';
import { getInitialUserState } from '../utils/workoutLogic';
import App from '../App';
import { ActiveWorkoutScreen } from './ActiveWorkoutScreen';
import { AiCoachScreen } from './AiCoachScreen';
import { ExerciseDetailScreen } from './ExerciseDetailScreen';
import { HomeScreen } from './HomeScreen';
import { NotificationsScreen } from './NotificationsScreen';
import { OnboardingScreen } from './OnboardingScreen';
import { ProfileCatScreen } from './ProfileCatScreen';
import { ProgressCalendarScreen } from './ProgressCalendarScreen';
import { WorkoutCompleteScreen } from './WorkoutCompleteScreen';

const noop = () => {};
const noopAsync = async () => {};

test('React screens render cleanly without DOM runtime errors', () => {
  const userState = {
    ...getInitialUserState(),
    onboardingCompleted: true,
    favoriteExerciseIds: ['bodyweight-squat'],
    completedTodayIds: ['warmup-joints'],
  };
  const plan = getTodayWorkoutPlan(userState.goal, EXERCISES);
  const sampleExercise = EXERCISES[1];

  const appShellHtml = renderToStaticMarkup(<App />);
  assert.match(appShellHtml, /Đang đánh thức mèo Mochi/);

  const homeHtml = renderToStaticMarkup(
    <HomeScreen
      userState={userState}
      todayDateKey="2026-12-11"
      todayWorkoutTitle={plan.title}
      todayWorkoutSubtitle={plan.subtitle}
      todayExercises={plan.exercises}
      onStartWorkout={noop}
      onToggleExercise={noop}
      onInspectExercise={noop}
    />
  );
  assert.match(homeHtml, /Buổi tập hôm nay/);
  assert.match(homeHtml, new RegExp(plan.title));

  const activeWorkoutHtml = renderToStaticMarkup(
    <ActiveWorkoutScreen
      workoutTitle={plan.title}
      exercises={plan.exercises}
      initialExerciseIndex={0}
      mochiTipsEnabled={true}
      onExit={noop}
      onReviewGuide={noop}
      onFinishWorkout={noop}
    />
  );
  assert.match(activeWorkoutHtml, /Nghỉ giữa hiệp/);
  assert.match(activeWorkoutHtml, /Xem lại hướng dẫn tư thế/);

  const detailHtml = renderToStaticMarkup(
    <ExerciseDetailScreen
      exercise={sampleExercise}
      isFavorite={true}
      onBack={noop}
      onToggleFavorite={noop}
      onStartExercise={noop}
    />
  );
  assert.match(detailHtml, /Nhóm cơ tác động/);
  assert.match(detailHtml, /Hướng dẫn từng bước/);

  const completeHtml = renderToStaticMarkup(
    <WorkoutCompleteScreen
      displayName={userState.displayName}
      workoutTitle={plan.title}
      durationMinutes={15}
      completedCount={plan.exercises.length}
      totalCount={plan.exercises.length}
      newStreakDays={1}
      initialMood="Vừa sức"
      onReturnHome={noop}
    />
  );
  assert.match(completeHtml, /Hoàn thành buổi tập/);

  const progressHtml = renderToStaticMarkup(
    <ProgressCalendarScreen
      userState={userState}
      todayDateKey="2026-12-11"
      sessions={[]}
      onDeleteSession={noopAsync}
    />
  );
  assert.match(progressHtml, /Tiến độ tập luyện/);

  const profileHtml = renderToStaticMarkup(
    <ProfileCatScreen
      userState={userState}
      authUser={{
        id: 'u1',
        email: null,
        displayName: 'Linh',
        isGuest: true,
        createdAt: '2026-12-11T00:00:00.000Z',
      }}
      authBusy={false}
      aiAvailable={false}
      aiMode="local-coach"
      storageMode="device"
      onUpdateProfile={noop}
      onOpenAiCoach={noop}
      onResetJourney={noop}
      onRegister={async () => null}
      onLogin={async () => null}
      onLogout={noopAsync}
    />
  );
  assert.match(profileHtml, /Tài khoản SakuraGym/);

  const notifHtml = renderToStaticMarkup(
    <NotificationsScreen
      notifications={DEFAULT_NOTIFICATIONS}
      unreadIds={[]}
      onBack={noop}
      onMarkAllRead={noop}
      onMarkOneRead={noop}
      onDeleteNotification={noop}
    />
  );
  assert.match(notifHtml, /Thông báo/);

  const coachHtml = renderToStaticMarkup(
    <AiCoachScreen
      messages={INITIAL_CHAT_MESSAGES}
      userState={userState}
      aiAvailable={false}
      aiMode="local-coach"
      onBack={noop}
      onOpenSettings={noop}
      onSendMessage={noopAsync}
      onClearChat={noopAsync}
    />
  );
  assert.match(coachHtml, /Trợ lý Mèo Mochi/);

  const onboardingHtml = renderToStaticMarkup(
    <OnboardingScreen
      initialName="Linh"
      initialGoal="Giữ dáng nhẹ nhàng"
      initialFrequency={4}
      onComplete={noop}
      onSkip={noop}
    />
  );
  assert.match(onboardingHtml, /Chào mừng bạn mới!/);
});
