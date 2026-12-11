import React, { useMemo, useState } from 'react';
import type { SakuraUserState, WorkoutSession } from '../types/api';
import { buildMonthCalendar } from '../utils/workoutLogic';
import { MaterialIcon } from './SakuraMedia';

interface ProgressCalendarScreenProps {
  userState: SakuraUserState;
  todayDateKey: string;
  sessions: WorkoutSession[];
  onDeleteSession: (sessionId: string) => Promise<void>;
}

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function parseDateKey(dateKey: string): { year: number; monthZeroBased: number } {
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
    return { year: parts[0], monthZeroBased: Math.max(0, Math.min(11, parts[1] - 1)) };
  }
  const now = new Date();
  return { year: now.getFullYear(), monthZeroBased: now.getMonth() };
}

function formatDisplayDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

export function ProgressCalendarScreen({
  userState,
  todayDateKey,
  sessions,
  onDeleteSession,
}: ProgressCalendarScreenProps) {
  const initial = parseDateKey(todayDateKey);
  const [viewYear, setViewYear] = useState<number>(initial.year);
  const [viewMonth, setViewMonth] = useState<number>(initial.monthZeroBased);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const calendarCells = useMemo(
    () => buildMonthCalendar(viewYear, viewMonth, userState.completedDates, todayDateKey, 31),
    [viewYear, viewMonth, userState.completedDates, todayDateKey]
  );

  const viewedMonthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthSessions = useMemo(
    () => sessions.filter((s) => s.dateKey.startsWith(viewedMonthPrefix)),
    [sessions, viewedMonthPrefix]
  );
  const monthMinutes = useMemo(
    () => monthSessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [monthSessions]
  );

  const selectedDaySessions = useMemo(
    () => (selectedDateKey ? sessions.filter((s) => s.dateKey === selectedDateKey) : []),
    [sessions, selectedDateKey]
  );

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
    setSelectedDateKey(null);
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
    setSelectedDateKey(null);
  }

  async function handleDeleteSession(sessionId: string) {
    if (deletingId) return;
    setDeleteError(null);
    setDeletingId(sessionId);
    try {
      await onDeleteSession(sessionId);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Không thể xóa buổi tập lúc này.');
    } finally {
      setDeletingId(null);
    }
  }

  const milestones = [
    {
      id: 'first-step',
      title: 'Bước khởi đầu',
      description: 'Hoàn thành buổi tập đầu tiên',
      icon: 'workspace_premium',
      achieved: userState.totalSessions >= 1,
      progressLabel: userState.totalSessions >= 1 ? 'Đã đạt' : `${userState.totalSessions} / 1`,
    },
    {
      id: 'seven-days',
      title: 'Cánh hoa bền bỉ',
      description: 'Duy trì chuỗi 7 ngày liên tiếp',
      icon: 'spa',
      achieved: userState.streakDays >= 7,
      progressLabel: userState.streakDays >= 7 ? 'Đã đạt' : `${Math.min(userState.streakDays, 7)} / 7`,
    },
    {
      id: 'hundred-mins',
      title: '100 phút kiên trì',
      description: 'Tích lũy 100 phút vận động',
      icon: 'schedule',
      achieved: userState.totalMinutes >= 100,
      progressLabel:
        userState.totalMinutes >= 100 ? 'Đã đạt' : `${Math.min(userState.totalMinutes, 100)} / 100`,
    },
    {
      id: 'five-sessions',
      title: '5 buổi đều đặn',
      description: 'Hoàn thành tổng cộng 5 buổi tập',
      icon: 'fitness_center',
      achieved: userState.totalSessions >= 5,
      progressLabel:
        userState.totalSessions >= 5 ? 'Đã đạt' : `${Math.min(userState.totalSessions, 5)} / 5`,
    },
  ];
  const achievedCount = milestones.filter((m) => m.achieved).length;

  return (
    <div className="flex flex-col gap-section">
      {/* Page Title */}
      <section className="flex flex-col gap-gutter-xs" aria-label="Tiêu đề tiến độ">
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
          Tiến độ tập luyện
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
          Mỗi ngày một chút đều đặn là điều tuyệt vời nhất.
        </p>
      </section>

      {/* Glanceable Top Metrics */}
      <section className="grid grid-cols-2 gap-gutter-md items-stretch" aria-label="Chỉ số tổng quan">
        <article className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="local_fire_department" filled />
            </span>
            <span className="font-label text-label-md text-light-tertiary dark:text-dark-tertiary">
              {userState.streakDays > 0 ? 'Đang giữ nhịp' : 'Sẵn sàng'}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {userState.streakDays} ngày
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Chuỗi liên tiếp • Tổng {userState.totalSessions} buổi
            </span>
          </div>
        </article>

        <article className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="schedule" />
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tháng {viewMonth + 1}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {monthMinutes} phút
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {monthSessions.length} buổi trong tháng
            </span>
          </div>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-start">
        {/* Monthly Sakura Streak Calendar */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md" aria-label="Lịch tập theo tháng">
          <article className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Tháng trước"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-sakura-mist dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <MaterialIcon name="chevron_left" />
                </button>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface px-1 tabular-nums">
                  Tháng {viewMonth + 1}, {viewYear}
                </h2>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Tháng sau"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-sakura-mist dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <MaterialIcon name="chevron_right" />
                </button>
              </div>

              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-tertiary dark:bg-dark-tertiary" aria-hidden="true" />
                  Đã tập
                </span>
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-full bg-light-primary dark:bg-dark-primary" aria-hidden="true" />
                  Hôm nay
                </span>
              </div>
            </header>

            {/* Day Labels */}
            <div className="grid grid-cols-7 gap-gutter-xs text-center">
              {WEEKDAY_LABELS.map((day) => (
                <span
                  key={day}
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-gutter-xs text-center">
              {calendarCells.map((cell, idx) => {
                if (cell.dayNumber === null || !cell.dateKey) {
                  return <span key={`blank-${idx}`} />;
                }

                const isSelected = selectedDateKey === cell.dateKey;
                const isTodayCompleted = cell.isToday && cell.isCompleted;
                let pillClass =
                  'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container';
                if (isTodayCompleted) {
                  pillClass =
                    'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary ring-2 ring-light-primary dark:ring-dark-primary';
                } else if (cell.isToday) {
                  pillClass =
                    'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary';
                } else if (cell.isCompleted) {
                  pillClass =
                    'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary';
                }

                if (isSelected && !isTodayCompleted) {
                  pillClass += ' ring-2 ring-light-primary dark:ring-dark-primary';
                }

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.dateKey)}
                    aria-label={`Ngày ${cell.dayNumber} tháng ${viewMonth + 1}${cell.isCompleted ? ', đã tập' : cell.isToday ? ', hôm nay' : ''}`}
                    aria-pressed={isSelected}
                    className={`mx-auto inline-flex items-center justify-center w-9 h-9 rounded-full font-label text-label-md tabular-nums transition-colors ${pillClass}`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            {/* Selected Day Details */}
            {selectedDateKey && (
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Ngày {formatDisplayDate(selectedDateKey)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(null)}
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary"
                  >
                    Đóng
                  </button>
                </div>

                {selectedDaySessions.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {selectedDateKey === todayDateKey
                      ? 'Hôm nay chưa có buổi tập nào được lưu. Hoàn thành bài tập để ghi dấu nhé!'
                      : 'Chưa có buổi tập nào trong ngày này.'}
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-xs">
                    {selectedDaySessions.map((session) => (
                      <div
                        key={session.id}
                        className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {session.workoutTitle}
                          </span>
                          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {session.durationMinutes} phút • {session.completedExercises}/{session.totalExercises} bài tập
                          </span>
                        </div>
                        <span className="rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary px-3 py-1 font-label text-label-sm">
                          {session.mood}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        </section>

        {/* Beginner Milestones */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-md" aria-label="Cột mốc khích lệ">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Cột mốc cùng mèo Mochi
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {achievedCount} / {milestones.length} đạt được
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {milestones.map((m) => (
              <article
                key={m.id}
                className={`w-full rounded-lg border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md ${
                  m.achieved
                    ? 'bg-light-surface-container-low dark:bg-dark-surface-container'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-gutter-md">
                  <span
                    className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${
                      m.achieved
                        ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                        : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                    }`}
                  >
                    <MaterialIcon name={m.icon} filled />
                  </span>
                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {m.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {m.description}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-gutter-md py-gutter-xs font-label text-label-md tabular-nums whitespace-nowrap ${
                    m.achieved
                      ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                      : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                  }`}
                >
                  {m.progressLabel}
                </span>
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Workout Sessions History */}
      <section className="flex flex-col gap-gutter-md" aria-label="Lịch sử buổi tập gần đây">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Lịch sử buổi tập gần đây
          </h2>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {sessions.length} buổi đã lưu
          </span>
        </div>

        {deleteError && (
          <p
            role="alert"
            className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
          >
            {deleteError}
          </p>
        )}

        {sessions.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="history" />
            </span>
            <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Chưa có buổi tập nào được lưu
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
              Hãy bắt đầu buổi tập đầu tiên ở tab Hôm nay để mèo Mochi ghi lại hành trình của bạn nhé!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-sm lg:gap-gutter-md">
            {sessions.map((session) => (
              <article
                key={session.id}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                    <MaterialIcon name="check_circle" filled />
                  </span>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {session.workoutTitle}
                      </h3>
                      <span className="rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-2.5 py-0.5 font-label text-label-sm whitespace-nowrap">
                        {session.mood}
                      </span>
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                      {formatDisplayDate(session.dateKey)} • {session.durationMinutes} phút •{' '}
                      {session.completedExercises}/{session.totalExercises} bài tập
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={deletingId === session.id}
                  onClick={() => void handleDeleteSession(session.id)}
                  aria-label={`Xóa buổi tập ${session.workoutTitle} ngày ${formatDisplayDate(session.dateKey)}`}
                  className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:text-light-error dark:hover:text-dark-error transition-colors disabled:opacity-50"
                >
                  <MaterialIcon name="delete_outline" className="text-body-lg" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
