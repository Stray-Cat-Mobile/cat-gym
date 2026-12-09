import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { SAKURA_IMAGES, SESSION_DURATION_OPTIONS } from '../data/sakuraData';
import { SakuraUserState } from '../utils/workoutLogic';
import { MaterialIcon, ResilientImage } from './SakuraMedia';

interface ProfileCatScreenProps {
  userState: SakuraUserState;
  authUser: User | null;
  authBusy: boolean;
  aiAvailable: boolean;
  onUpdateDuration: (minutes: number) => void;
  onToggleReminder: () => void;
  onToggleMochiTips: () => void;
  onToggleTheme: () => void;
  onOpenAiCoach: () => void;
  onResetJourney: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
}

export function ProfileCatScreen({
  userState,
  authUser,
  authBusy,
  aiAvailable,
  onUpdateDuration,
  onToggleReminder,
  onToggleMochiTips,
  onToggleTheme,
  onOpenAiCoach,
  onResetJourney,
  onSignInGoogle,
  onSignOut,
}: ProfileCatScreenProps) {
  const [showDurationPicker, setShowDurationPicker] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex flex-col gap-section">
      {/* Profile Identity Block */}
      <section aria-label="Thông tin hồ sơ và mèo đồng hành">
        <article className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-lg">
          <div className="flex items-center gap-gutter-lg">
            <ResilientImage
              src={SAKURA_IMAGES.mochiCoach}
              alt={`Ảnh đại diện mèo Mochi và ${userState.displayName}`}
              className="w-20 h-20 object-cover rounded-full border-2 border-light-primary dark:border-dark-primary shrink-0"
              fallbackLabel="Mochi"
            />
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {userState.displayName} &amp; Mèo Mochi
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Người mới • Tập cùng nhau từ tháng 12
              </p>
              <div className="pt-gutter-xs flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums">
                  Mục tiêu: {userState.weeklyFrequency} buổi / tuần
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0">
            {authUser ? (
              <div className="flex flex-col sm:items-end gap-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap">
                  <MaterialIcon name="cloud_done" className="text-body-md" />
                  Đã đồng bộ Google
                </span>
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {authUser.email}
                </span>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignInGoogle}
                className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm font-label text-label-md hover:bg-sakura-mist dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <MaterialIcon name="cloud_sync" className="text-body-lg" />
                <span>{authBusy ? 'Đang kết nối...' : 'Đồng bộ tài khoản Google'}</span>
              </button>
            )}
          </div>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-start">
        {/* Training Preferences */}
        <section className="lg:col-span-6 flex flex-col gap-gutter-md" aria-label="Nhịp độ và nhắc lịch">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Mục tiêu &amp; Nhịp độ
          </h2>

          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <button
                type="button"
                onClick={() => setShowDurationPicker((prev) => !prev)}
                aria-expanded={showDurationPicker}
                className="w-full flex items-center justify-between gap-gutter-md text-left"
              >
                <div className="flex items-center gap-gutter-md">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                    <MaterialIcon name="schedule" />
                  </span>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Thời lượng mỗi buổi
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {userState.sessionMinutes} phút nhẹ nhàng
                    </span>
                  </div>
                </div>
                <MaterialIcon
                  name={showDurationPicker ? 'expand_less' : 'chevron_right'}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
              </button>

              {showDurationPicker && (
                <div className="flex flex-wrap gap-2 pt-1" role="group" aria-label="Chọn thời lượng buổi tập">
                  {SESSION_DURATION_OPTIONS.map((mins) => {
                    const active = userState.sessionMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => onUpdateDuration(mins)}
                        aria-pressed={active}
                        className={`min-h-[40px] rounded-full px-4 py-1.5 border font-label text-label-md tabular-nums transition-colors ${
                          active
                            ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                        }`}
                      >
                        {mins} phút
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                  <MaterialIcon name="alarm" />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Nhắc lịch tập
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {userState.reminderTime} sáng hằng ngày
                  </span>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={userState.reminderEnabled}
                aria-label="Bật nhắc lịch tập"
                onClick={onToggleReminder}
                className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors duration-state-change shrink-0 ${
                  userState.reminderEnabled
                    ? 'bg-light-primary dark:bg-dark-primary justify-end'
                    : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-light-on-primary dark:bg-dark-on-primary shadow-sm" />
              </button>
            </div>

            <div className="p-gutter-lg flex items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                  <MaterialIcon name="pets" filled />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Lời khích lệ từ Mochi
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Hiện gợi ý sau mỗi hiệp
                  </span>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={userState.mochiTipsEnabled}
                aria-label="Bật lời khích lệ từ Mochi"
                onClick={onToggleMochiTips}
                className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors duration-state-change shrink-0 ${
                  userState.mochiTipsEnabled
                    ? 'bg-light-primary dark:bg-dark-primary justify-end'
                    : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-light-on-primary dark:bg-dark-on-primary shadow-sm" />
              </button>
            </div>
          </div>
        </section>

        {/* AI Coach + Appearance & Journey */}
        <div className="lg:col-span-6 flex flex-col gap-section">
          {/* Gemini AI Assistant Card (No API key form — managed securely on server) */}
          <section className="flex flex-col gap-gutter-md" aria-label="Trợ lý AI Mèo Mochi">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Trợ lý AI Mèo Mochi
              </h2>
              <span
                className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap ${
                  aiAvailable
                    ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                }`}
              >
                {aiAvailable ? 'Đã sẵn sàng' : 'Chưa kích hoạt'}
              </span>
            </div>

            <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Mèo Mochi luôn sẵn sàng trả lời câu hỏi về tư thế, cách thở và gợi ý bài tập nhẹ nhàng riêng cho mục tiêu của bạn.
              </p>

              <button
                type="button"
                onClick={onOpenAiCoach}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm transition-colors duration-state-change hover:bg-sakura-blush dark:hover:bg-dark-surface-variant"
              >
                <MaterialIcon name="auto_awesome" filled className="text-body-lg" />
                <span className="font-label text-label-lg whitespace-nowrap">Mở Trợ lý AI Mèo Mochi</span>
              </button>
            </article>
          </section>

          {/* Appearance & Account */}
          <section className="flex flex-col gap-gutter-md" aria-label="Giao diện và tài khoản">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Giao diện &amp; Lộ trình
            </h2>

            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              <button
                type="button"
                onClick={onToggleTheme}
                className="w-full p-gutter-lg flex items-center justify-between gap-gutter-md text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <div className="flex items-center gap-gutter-md">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                    <MaterialIcon name={userState.themeMode === 'dark' ? 'dark_mode' : 'spa'} filled />
                  </span>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Chủ đề giao diện
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {userState.themeMode === 'dark' ? 'Hoa anh đào ban đêm' : 'Hoa anh đào ấm áp'}
                    </span>
                  </div>
                </div>
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary whitespace-nowrap">
                  Đổi màu
                </span>
              </button>

              <div className="p-gutter-lg flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setConfirmReset((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-gutter-md text-left"
                >
                  <div className="flex items-center gap-gutter-md">
                    <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shrink-0">
                      <MaterialIcon name="refresh" />
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Đặt lại lộ trình cơ bản
                      </span>
                      <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Bắt đầu lại từ tuần 1
                      </span>
                    </div>
                  </div>
                  <MaterialIcon name="chevron_right" className="text-light-on-surface-variant dark:text-dark-on-surface-variant" />
                </button>

                {confirmReset && (
                  <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex items-center justify-between gap-3">
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Đặt lại mục tiêu và chuỗi tập?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[36px] px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReset(false);
                          onResetJourney();
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                      >
                        Đặt lại
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Isolated Destructive Action */}
          <div className="pt-gutter-sm">
            <button
              type="button"
              onClick={authUser ? onSignOut : onResetJourney}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant px-gutter-xl py-gutter-md transition-colors duration-state-change hover:bg-light-error-container dark:hover:bg-dark-error-container"
            >
              <MaterialIcon name="logout" className="text-body-lg" />
              <span className="font-label text-label-lg whitespace-nowrap">
                {authUser ? 'Đăng xuất tài khoản' : 'Quay lại thiết lập ban đầu'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
