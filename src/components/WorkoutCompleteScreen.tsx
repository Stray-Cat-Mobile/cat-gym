import React, { useState } from 'react';
import { MOOD_OPTIONS, SAKURA_IMAGES } from '../data/sakuraData';
import type { MoodOption } from '../types/api';
import { MaterialIcon, ResilientImage } from './SakuraMedia';

interface WorkoutCompleteScreenProps {
  displayName: string;
  workoutTitle: string;
  durationMinutes: number;
  completedCount: number;
  totalCount: number;
  newStreakDays: number;
  initialMood: MoodOption;
  isSaving?: boolean;
  onReturnHome: (selectedMood: MoodOption) => void;
}

export function WorkoutCompleteScreen({
  displayName,
  workoutTitle,
  durationMinutes,
  completedCount,
  totalCount,
  newStreakDays,
  initialMood,
  isSaving = false,
  onReturnHome,
}: WorkoutCompleteScreenProps) {
  const [selectedMood, setSelectedMood] = useState<MoodOption>(initialMood);

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center">
      <div className="min-h-screen lg:min-h-0 w-full max-w-md lg:max-w-xl mx-auto bg-light-surface dark:bg-dark-surface lg:bg-light-surface-container-lowest lg:dark:bg-dark-surface-container-low lg:rounded-xl lg:border lg:border-light-outline-variant lg:dark:border-dark-outline-variant flex flex-col justify-between px-page-margin lg:px-10 py-gutter-xl lg:py-10 gap-section">
        {/* Top Celebration Badge */}
        <header className="flex items-center justify-center pt-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary px-gutter-lg py-gutter-xs">
            <MaterialIcon name="workspace_premium" filled className="text-body-md" />
            <span className="font-label text-label-md whitespace-nowrap">Hoàn thành buổi tập</span>
          </span>
        </header>

        {/* Main Celebration Content */}
        <main className="flex-1 flex flex-col items-center justify-center gap-section text-center">
          {/* Mascot Celebration Illustration */}
          <div className="w-48 h-48 rounded-full overflow-hidden border-2 border-sakura-petal bg-light-surface-container-low dark:bg-dark-surface-container">
            <ResilientImage
              src={SAKURA_IMAGES.mochiCelebrate}
              alt="Mèo Mochi vỗ tay chúc mừng bạn hoàn thành buổi tập dưới cánh hoa anh đào"
              className="w-full h-full object-cover"
              fallbackLabel="Chúc mừng!"
            />
          </div>

          {/* Congratulatory Headline */}
          <div className="flex flex-col gap-gutter-sm max-w-xs">
            <h1 className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface text-balance">
              Tuyệt vời quá, {displayName} ơi!
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Bạn đã hoàn thành trọn vẹn buổi tập {workoutTitle} cùng mèo Mochi.
            </p>
          </div>

          {/* Summary Metrics */}
          <section className="w-full grid grid-cols-3 gap-gutter-sm items-stretch" aria-label="Tổng kết buổi tập">
            <div className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Thời gian
              </span>
              <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {durationMinutes} phút
              </span>
            </div>

            <div className="h-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bài tập
              </span>
              <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {completedCount} / {totalCount}
              </span>
            </div>

            <div className="h-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs">
              <span className="font-label text-label-md text-light-tertiary dark:text-dark-tertiary">
                Chuỗi mới
              </span>
              <span className="font-headline text-title-lg text-light-tertiary dark:text-dark-tertiary tabular-nums">
                {newStreakDays} ngày
              </span>
            </div>
          </section>

          {/* Gentle Effort Check-in */}
          <section className="w-full flex flex-col items-center gap-gutter-md" aria-label="Cảm nhận sau buổi tập">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Hôm nay bạn thấy buổi tập thế nào?
            </span>
            <div className="flex flex-wrap items-center justify-center gap-gutter-sm" role="group" aria-label="Chọn cảm nhận">
              {MOOD_OPTIONS.map((mood) => {
                const active = selectedMood === mood;
                return (
                  <button
                    key={mood}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMood(mood)}
                    className={`min-h-[44px] rounded-full border px-gutter-lg py-gutter-sm font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    {mood}
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        {/* Primary Return Action */}
        <footer className="w-full pb-gutter-sm">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onReturnHome(selectedMood)}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-xl py-gutter-md transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95 disabled:opacity-60"
          >
            <MaterialIcon name="home" filled />
            <span className="font-label text-label-lg whitespace-nowrap">
              {isSaving ? 'Đang lưu...' : 'Quay về trang chủ'}
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
}
