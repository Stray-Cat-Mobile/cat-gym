import React from 'react';
import { MaterialIcon, SakuraBrandMark } from './SakuraMedia';

export type MainTab = 'home' | 'library' | 'progress' | 'profile';

interface AppShellProps {
  activeTab: MainTab;
  unreadCount: number;
  showFloatingAi?: boolean;
  isSynced?: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenNotifications: () => void;
  onOpenAiCoach: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ key: MainTab; label: string; icon: string }> = [
  { key: 'home', label: 'Hôm nay', icon: 'home' },
  { key: 'library', label: 'Bài tập', icon: 'fitness_center' },
  { key: 'progress', label: 'Tiến độ', icon: 'calendar_month' },
  { key: 'profile', label: 'Mèo & Tôi', icon: 'pets' },
];

export function AppShell({
  activeTab,
  unreadCount,
  showFloatingAi = true,
  isSynced = false,
  onSelectTab,
  onOpenNotifications,
  onOpenAiCoach,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col lg:flex-row">
      {/* Desktop Sidebar Rail (hidden on mobile; full-bleed responsive layout on >= 1024px) */}
      <aside
        aria-label="Thanh điều hướng máy tính"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-5 justify-between"
      >
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-gutter-sm px-2 pt-1">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <SakuraBrandMark className="w-5 h-5" />
            </span>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              SakuraGym
            </span>
          </div>

          <nav aria-label="Điều hướng chính máy tính">
            <ul className="flex flex-col gap-1.5">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onSelectTab(item.key)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl font-label text-label-lg transition-colors duration-state-change whitespace-nowrap ${
                        isActive
                          ? 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                      }`}
                    >
                      <MaterialIcon name={item.icon} filled={isActive} className="text-xl" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}

              <li>
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 rounded-xl font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change whitespace-nowrap"
                >
                  <span className="flex items-center gap-3">
                    <MaterialIcon name="notifications" className="text-xl" />
                    <span>Thông báo</span>
                  </span>
                  {unreadCount > 0 && (
                    <span className="font-label text-label-sm tabular-nums text-light-primary dark:text-dark-primary">
                      {unreadCount} mới
                    </span>
                  )}
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onOpenAiCoach}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-4 py-3 font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95 whitespace-nowrap"
          >
            <MaterialIcon name="auto_awesome" filled className="text-body-lg" />
            <span>Hỏi Mochi AI</span>
          </button>

          <p className="text-center font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {isSynced ? 'Đã đồng bộ đám mây' : 'Chế độ lưu trên thiết bị'}
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-h-screen w-full max-w-md mx-auto lg:max-w-none bg-light-surface dark:bg-dark-surface flex flex-col relative">
        {/* Mobile Sticky App Header (exact Stitch parity) */}
        <header className="lg:hidden sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant px-page-margin py-gutter-md flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-gutter-sm min-h-[44px]"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <SakuraBrandMark className="w-5 h-5" />
            </span>
            <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              SakuraGym
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'}
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container active:scale-95"
          >
            <MaterialIcon name="notifications" className="text-light-primary dark:text-dark-primary" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full lg:max-w-5xl lg:mx-auto px-page-margin lg:px-10 pt-gutter-lg lg:pt-8 pb-28 lg:pb-12 flex flex-col gap-section">
          {children}
        </main>

        {/* Mobile Floating Mochi AI Chat Bubble */}
        {showFloatingAi && (
          <div className="lg:hidden fixed bottom-20 left-1/2 -translate-x-1/2 w-full max-w-md px-page-margin z-30 flex justify-end pointer-events-none">
            <button
              type="button"
              onClick={onOpenAiCoach}
              aria-label="Hỏi Trợ lý AI Mèo Mochi"
              className="pointer-events-auto min-h-[44px] inline-flex items-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-2 border-light-surface-container-lowest dark:border-dark-surface px-gutter-md py-gutter-sm shadow-md transition-transform duration-state-change hover:bg-light-primary-container active:scale-95"
            >
              <MaterialIcon name="auto_awesome" filled className="text-body-lg" />
              <span className="font-label text-label-md whitespace-nowrap">Hỏi Mochi AI</span>
            </button>
          </div>
        )}

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Điều hướng chính"
          className="lg:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-20 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border-t border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm"
        >
          <ul className="grid grid-cols-4 gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onSelectTab(item.key)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full min-h-[48px] flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs rounded-md transition-colors duration-state-change ${
                      isActive
                        ? 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    <MaterialIcon name={item.icon} filled={isActive} />
                    <span className="font-label text-label-md whitespace-nowrap">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
