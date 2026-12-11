import React, { useState } from 'react';
import { FREQUENCY_OPTIONS, GOAL_OPTIONS, SAKURA_IMAGES } from '../data/sakuraData';
import type { GoalOption } from '../types/api';
import { MaterialIcon, ResilientImage, SakuraBrandMark } from './SakuraMedia';

interface OnboardingScreenProps {
  initialName: string;
  initialGoal: GoalOption;
  initialFrequency: number;
  onComplete: (displayName: string, goal: GoalOption, weeklyFrequency: number) => void;
  onSkip: () => void;
}

export function OnboardingScreen({
  initialName,
  initialGoal,
  initialFrequency,
  onComplete,
  onSkip,
}: OnboardingScreenProps) {
  const [displayName, setDisplayName] = useState<string>(initialName);
  const [selectedGoal, setSelectedGoal] = useState<GoalOption>(initialGoal);
  const [selectedFrequency, setSelectedFrequency] = useState<number>(initialFrequency);

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center">
      <div className="min-h-screen lg:min-h-0 w-full max-w-md lg:max-w-3xl mx-auto bg-light-surface dark:bg-dark-surface lg:bg-light-surface-container-lowest lg:dark:bg-dark-surface-container-low lg:rounded-xl lg:border lg:border-light-outline-variant lg:dark:border-dark-outline-variant flex flex-col justify-between px-page-margin lg:px-10 py-gutter-xl lg:py-10 gap-section">
        {/* Brand & Skip */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <SakuraBrandMark className="w-5 h-5" />
            </span>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              SakuraGym
            </span>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary px-gutter-sm py-gutter-xs transition-colors"
          >
            Bỏ qua
          </button>
        </header>

        {/* Onboarding Body */}
        <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-section items-center">
          {/* Mascot & Welcome */}
          <section
            className="lg:col-span-5 flex flex-col items-center text-center gap-gutter-md"
            aria-label="Lời chào mừng"
          >
            <div className="w-36 h-36 lg:w-44 lg:h-44 rounded-full overflow-hidden border-2 border-sakura-petal bg-light-surface-container-low dark:bg-dark-surface-container">
              <ResilientImage
                src={SAKURA_IMAGES.mochiCoach}
                alt="Mèo Mochi chào mừng bạn bắt đầu hành trình tập gym nhẹ nhàng"
                className="w-full h-full object-cover"
                fallbackLabel="Mèo Mochi"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs max-w-xs">
              <h1 className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface text-balance">
                Chào mừng bạn mới!
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Chọn nhịp độ phù hợp để mèo Mochi đồng hành cùng bạn từ những buổi đầu tiên.
              </p>
            </div>
          </section>

          {/* Selectors */}
          <div className="lg:col-span-7 flex flex-col gap-section">
            {/* Display Name Input */}
            <section className="flex flex-col gap-gutter-sm" aria-label="Tên của bạn">
              <label
                htmlFor="onboarding-display-name"
                className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Tên của bạn
              </label>
              <input
                id="onboarding-display-name"
                type="text"
                value={displayName}
                maxLength={80}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nhập tên để Mochi gọi bạn nhé (vd: Linh)"
                className="w-full min-h-[46px] rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </section>

            {/* Goal Selection */}
            <section className="flex flex-col gap-gutter-md" aria-label="Chọn mục tiêu">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Mục tiêu của bạn
              </h2>
              <div className="flex flex-wrap gap-gutter-sm" role="group" aria-label="Chọn mục tiêu tập luyện">
                {GOAL_OPTIONS.map((goal) => {
                  const active = selectedGoal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedGoal(goal)}
                      className={`min-h-[44px] rounded-full px-gutter-lg py-gutter-sm border font-label text-label-md transition-colors duration-state-change whitespace-nowrap ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      {goal}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Weekly Frequency */}
            <section className="flex flex-col gap-gutter-md" aria-label="Số buổi mỗi tuần">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Số buổi mỗi tuần
              </h2>
              <div className="grid grid-cols-3 gap-gutter-sm" role="group" aria-label="Chọn số buổi tập">
                {FREQUENCY_OPTIONS.map((opt) => {
                  const active = selectedFrequency === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedFrequency(opt.value)}
                      className={`min-h-[76px] rounded-xl p-gutter-md border flex flex-col items-center justify-center gap-gutter-xs transition-colors duration-state-change ${
                        active
                          ? 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high'
                      }`}
                    >
                      <span className="font-headline text-title-lg tabular-nums whitespace-nowrap">
                        {opt.title}
                      </span>
                      <span
                        className={`font-label text-label-md whitespace-nowrap ${
                          active
                            ? 'text-light-primary dark:text-dark-primary'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {opt.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </main>

        {/* Primary CTA */}
        <footer className="w-full pb-gutter-sm">
          <button
            type="button"
            onClick={() => onComplete(displayName.trim() || 'Linh', selectedGoal, selectedFrequency)}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-xl py-gutter-md transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95"
          >
            <MaterialIcon name="spa" filled />
            <span className="font-label text-label-lg whitespace-nowrap">Bắt đầu hành trình</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
