import React from 'react';
import { SAKURA_IMAGES } from '../data/sakuraData';
import type { Exercise, SakuraUserState } from '../types/api';
import { buildWeeklyRhythm } from '../utils/workoutLogic';
import { MaterialIcon, ResilientImage } from './SakuraMedia';

interface HomeScreenProps {
  userState: SakuraUserState;
  todayDateKey: string;
  todayWorkoutTitle: string;
  todayWorkoutSubtitle: string;
  todayExercises: Exercise[];
  onStartWorkout: () => void;
  onToggleExercise: (exerciseId: string) => void;
  onInspectExercise: (exerciseId: string) => void;
}

function getTimeGreeting(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function HomeScreen({
  userState,
  todayDateKey,
  todayWorkoutTitle,
  todayWorkoutSubtitle,
  todayExercises,
  onStartWorkout,
  onToggleExercise,
  onInspectExercise,
}: HomeScreenProps) {
  const weeklyRhythm = buildWeeklyRhythm(userState.completedDates, todayDateKey);
  const completedCount = todayExercises.filter((ex) =>
    userState.completedTodayIds.includes(ex.id)
  ).length;
  const greeting = getTimeGreeting(new Date().getHours());

  return (
    <div className="flex flex-col gap-section">
      {/* Top Grid: Greeting + Weekly Streak + Today's Hero Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section lg:gap-6 items-start">
        {/* Greeting & Weekly Streak */}
        <section
          className="lg:col-span-5 flex flex-col gap-gutter-md"
          aria-label="Lời chào và chuỗi ngày tập"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              {greeting}, {userState.displayName}!
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Hôm nay trời dịu mát, mình tập nhẹ nhàng cùng mèo Mochi nhé.
            </p>
          </div>

          {/* Streak & 7-Day Rhythm Card */}
          <article className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
                  <MaterialIcon name="local_fire_department" filled className="text-title-md" />
                </span>
                <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Nhịp tập tuần này
                </h2>
              </div>
              <span className="shrink-0 inline-flex items-center gap-gutter-xs rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary px-gutter-md py-gutter-xs">
                <span className="font-label text-label-md tabular-nums whitespace-nowrap">
                  Chuỗi {userState.streakDays} ngày
                </span>
              </span>
            </header>

            <div className="grid grid-cols-7 gap-gutter-xs" role="list" aria-label="Các ngày trong tuần">
              {weeklyRhythm.map((day) => (
                <div
                  key={day.dateKey}
                  className="flex flex-col items-center gap-gutter-xs"
                  role="listitem"
                >
                  <span
                    className={`font-label text-label-md ${
                      day.status === 'today'
                        ? 'text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {day.label}
                  </span>

                  {day.status === 'completed' && (
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary"
                      aria-label={`${day.label} đã tập`}
                    >
                      <MaterialIcon name="check" className="text-body-md" />
                    </span>
                  )}

                  {day.status === 'today' && (
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                      aria-label="Hôm nay"
                    >
                      <MaterialIcon name="spa" filled className="text-body-md" />
                    </span>
                  )}

                  {day.status === 'upcoming' && (
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-label={`${day.label} chưa tập`}
                    >
                      <span className="font-label text-label-md tabular-nums">
                        {day.dayNumberLabel}
                      </span>
                    </span>
                  )}

                  {day.status === 'rest' && (
                    <span
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-label="Chủ nhật nghỉ ngơi"
                    >
                      <MaterialIcon name="bedtime" className="text-body-md" />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </article>
        </section>

        {/* Today's Workout Hero Card */}
        <section
          className="lg:col-span-7 flex flex-col gap-gutter-md"
          aria-label="Buổi tập hôm nay"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Buổi tập hôm nay
            </h2>
            <span className="font-label text-label-md text-light-primary dark:text-dark-primary tabular-nums whitespace-nowrap">
              Buổi {userState.totalSessions + 1} • Chuỗi {userState.streakDays} ngày
            </span>
          </div>

          <article className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg lg:p-6 flex flex-col gap-gutter-md relative overflow-hidden">
            <div className="grid grid-cols-12 gap-gutter-sm items-center">
              <div className="col-span-8 flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-xs text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="inline-flex items-center rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-gutter-md py-gutter-xs font-label text-label-md">
                    Người mới
                  </span>
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    · {userState.goal}
                  </span>
                </div>
                <h3 className="font-headline text-title-lg lg:text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {todayWorkoutTitle}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  {todayWorkoutSubtitle}
                </p>
              </div>

              <div className="col-span-4 flex justify-end">
                <ResilientImage
                  src={SAKURA_IMAGES.mochiCoach}
                  alt="Mèo Mochi đeo băng đô hoa anh đào cổ vũ bạn tập gym"
                  className="w-24 h-24 lg:w-28 lg:h-28 object-cover rounded-xl border border-light-outline-variant dark:border-dark-outline-variant"
                  fallbackLabel="Mochi"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs">
                <MaterialIcon name="schedule" className="text-light-primary dark:text-dark-primary text-body-md" />
                <span className="font-label text-label-md tabular-nums">
                  {userState.sessionMinutes} phút
                </span>
              </span>

              <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs">
                <MaterialIcon name="fitness_center" className="text-light-primary dark:text-dark-primary text-body-md" />
                <span className="font-label text-label-md tabular-nums">
                  {todayExercises.length} bài tập
                </span>
              </span>
            </div>

            <footer className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                disabled={todayExercises.length === 0}
                onClick={onStartWorkout}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-xl py-gutter-md transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95 disabled:opacity-50"
              >
                <MaterialIcon name="play_arrow" filled />
                <span className="font-label text-label-lg whitespace-nowrap">Bắt đầu buổi tập</span>
              </button>
            </footer>
          </article>
        </section>
      </div>

      {/* Today's Exercise List */}
      <section className="flex flex-col gap-gutter-md" aria-label="Danh sách bài tập">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Các bài tập hôm nay
          </h2>
          <span
            data-testid="today-progress-counter"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            {completedCount} / {todayExercises.length} đã xong
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-sm lg:gap-gutter-md">
          {todayExercises.map((exercise) => {
            const isDone = userState.completedTodayIds.includes(exercise.id);
            return (
              <div
                key={exercise.id}
                className={`w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md transition-colors duration-state-change ${
                  isDone
                    ? 'bg-light-surface-container-low dark:bg-dark-surface-container'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onInspectExercise(exercise.id)}
                  className="flex-1 flex items-center gap-gutter-md text-left min-w-0"
                  aria-label={`Xem hướng dẫn bài ${exercise.name}`}
                >
                  <span
                    className={`inline-flex items-center justify-center w-10 h-10 rounded-md shrink-0 ${
                      isDone
                        ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                        : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                    }`}
                  >
                    <MaterialIcon name={exercise.icon} />
                  </span>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {exercise.name}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                      {exercise.todayMeta}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleExercise(exercise.id)}
                  aria-pressed={isDone}
                  aria-label={
                    isDone
                      ? `Bỏ đánh dấu hoàn thành ${exercise.name}`
                      : `Đánh dấu hoàn thành ${exercise.name}`
                  }
                  className={`inline-flex items-center justify-center w-11 h-11 rounded-full shrink-0 transition-colors duration-state-change active:scale-95 ${
                    isDone
                      ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                      : 'bg-light-surface-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary hover:bg-sakura-blush dark:hover:bg-dark-surface-variant'
                  }`}
                >
                  <MaterialIcon name={isDone ? 'check' : 'play_arrow'} filled className="text-body-lg" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
