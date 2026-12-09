import React, { useState } from 'react';
import { TODAY_DATE_KEY } from '../data/sakuraData';
import { buildMonthCalendar, SakuraUserState } from '../utils/workoutLogic';
import { MaterialIcon } from './SakuraMedia';

interface ProgressCalendarScreenProps {
  userState: SakuraUserState;
}

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function ProgressCalendarScreen({ userState }: ProgressCalendarScreenProps) {
  const calendarCells = buildMonthCalendar(2026, 11, userState.completedDates, TODAY_DATE_KEY, 31);
  const [selectedDayNote, setSelectedDayNote] = useState<string | null>(null);

  const firstStepAchieved = userState.totalSessions >= 1;
  const sevenDayAchieved = userState.streakDays >= 7;
  const achievedCount = (firstStepAchieved ? 1 : 0) + (sevenDayAchieved ? 1 : 0);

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
              Đang giữ nhịp
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {userState.streakDays} ngày
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Chuỗi liên tiếp
            </span>
          </div>
        </article>

        <article className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="schedule" />
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tháng 12
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {userState.totalMinutes} phút
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {userState.totalSessions} buổi hoàn thành
            </span>
          </div>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-start">
        {/* Monthly Sakura Streak Calendar */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md" aria-label="Lịch tập tháng 12">
          <article className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Tháng 12, 2026
              </h2>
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

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => {
                      if (cell.isCompleted) {
                        setSelectedDayNote(
                          `Ngày ${cell.dayNumber}/12: Bạn đã hoàn thành buổi tập nhẹ nhàng cùng mèo Mochi!`
                        );
                      } else if (cell.isToday) {
                        setSelectedDayNote(
                          `Hôm nay (${cell.dayNumber}/12): Hãy hoàn thành buổi tập Thân dưới nhẹ nhàng để nối dài chuỗi nhé!`
                        );
                      } else {
                        setSelectedDayNote(`Ngày ${cell.dayNumber}/12: Ngày nghỉ phục hồi hoặc chưa có buổi tập.`);
                      }
                    }}
                    aria-label={`Ngày ${cell.dayNumber} tháng 12${cell.isCompleted ? ', đã tập' : cell.isToday ? ', hôm nay' : ''}`}
                    className={`mx-auto inline-flex items-center justify-center w-9 h-9 rounded-full font-label text-label-md tabular-nums transition-colors ${pillClass}`}
                  >
                    {cell.dayNumber}
                  </button>
                );
              })}
            </div>

            {selectedDayNote && (
              <p className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedDayNote}
              </p>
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
              {achievedCount} / 2 đạt được
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <article className="w-full rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary shrink-0">
                  <MaterialIcon name="workspace_premium" filled />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Bước khởi đầu
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Hoàn thành buổi tập đầu tiên
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap">
                {firstStepAchieved ? 'Đã đạt' : '0 / 1'}
              </span>
            </article>

            <article className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${
                    sevenDayAchieved
                      ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                      : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                  }`}
                >
                  <MaterialIcon name="spa" filled />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Cánh hoa bền bỉ
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Duy trì chuỗi 7 ngày liên tiếp
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-full px-gutter-md py-gutter-xs font-label text-label-md tabular-nums whitespace-nowrap ${
                  sevenDayAchieved
                    ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                }`}
              >
                {sevenDayAchieved ? 'Đã đạt' : `${Math.min(userState.streakDays, 7)} / 7`}
              </span>
            </article>
          </div>
        </section>
      </div>
    </div>
  );
}
