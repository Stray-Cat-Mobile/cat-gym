import React from 'react';
import { AppNotification } from '../data/sakuraData';
import { MaterialIcon } from './SakuraMedia';

interface NotificationsScreenProps {
  notifications: AppNotification[];
  unreadIds: string[];
  onBack: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
}

export function NotificationsScreen({
  notifications,
  unreadIds,
  onBack,
  onMarkAllRead,
  onMarkOneRead,
}: NotificationsScreenProps) {
  const hasUnread = unreadIds.length > 0;

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 py-gutter-md flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <MaterialIcon name="arrow_back" />
          </button>

          <h1 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Thông báo
          </h1>

          <button
            type="button"
            onClick={onMarkAllRead}
            className="min-h-[44px] font-label text-label-md text-light-primary dark:text-dark-primary hover:text-light-primary-container px-gutter-sm py-gutter-xs whitespace-nowrap transition-colors"
          >
            {hasUnread ? 'Đã đọc hết' : 'Đã đọc'}
          </button>
        </div>
      </header>

      {/* Notifications List */}
      <main className="flex-1 w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 py-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          {notifications.map((notif) => {
            const isUnread = unreadIds.includes(notif.id);
            const iconBg =
              notif.accent === 'tertiary'
                ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                : notif.accent === 'blush'
                  ? 'bg-sakura-blush dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                  : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary';

            return (
              <button
                key={notif.id}
                type="button"
                onClick={() => onMarkOneRead(notif.id)}
                className={`w-full text-left rounded-xl border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-start gap-gutter-md transition-colors duration-state-change ${
                  isUnread
                    ? 'bg-light-surface-container-low dark:bg-dark-surface-container'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                }`}
              >
                <span className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${iconBg}`}>
                  <MaterialIcon name={notif.icon} filled />
                </span>
                <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {notif.title}
                    </h2>
                    <span
                      className={`font-label text-label-md tabular-nums whitespace-nowrap ${
                        isUnread
                          ? 'text-light-primary dark:text-dark-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {notif.timeLabel}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {notif.body}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
