import React from 'react';
import type { AppNotification } from '../types/api';
import { MaterialIcon } from './SakuraMedia';

interface NotificationsScreenProps {
  notifications: AppNotification[];
  unreadIds: string[];
  onBack: () => void;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onDeleteNotification: (id: string) => void;
}

export function NotificationsScreen({
  notifications,
  unreadIds,
  onBack,
  onMarkAllRead,
  onMarkOneRead,
  onDeleteNotification,
}: NotificationsScreenProps) {
  const hasUnread = unreadIds.length > 0 || notifications.some((n) => !n.isRead);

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
            disabled={!hasUnread}
            className="min-h-[44px] font-label text-label-md text-light-primary dark:text-dark-primary hover:text-light-primary-container px-gutter-sm py-gutter-xs whitespace-nowrap transition-colors disabled:opacity-50"
          >
            {hasUnread ? 'Đã đọc hết' : 'Đã đọc'}
          </button>
        </div>
      </header>

      {/* Notifications List */}
      <main className="flex-1 w-full max-w-md lg:max-w-2xl mx-auto px-page-margin lg:px-8 py-gutter-lg flex flex-col gap-gutter-md">
        {notifications.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm my-6">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="notifications_none" />
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Chưa có thông báo mới
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
              Khi bạn hoàn thành buổi tập hoặc đạt cột mốc mới cùng mèo Mochi, thông báo sẽ hiện ở đây nhé!
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {notifications.map((notif) => {
              const isUnread = !notif.isRead;
              const iconBg =
                notif.accent === 'tertiary'
                  ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                  : notif.accent === 'blush'
                    ? 'bg-sakura-blush dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary';

              return (
                <article
                  key={notif.id}
                  className={`w-full rounded-xl border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-start gap-gutter-sm transition-colors duration-state-change ${
                    isUnread
                      ? 'bg-light-surface-container-low dark:bg-dark-surface-container'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onMarkOneRead(notif.id)}
                    className="flex-1 flex items-start gap-gutter-md text-left min-w-0"
                  >
                    <span className={`inline-flex items-center justify-center w-10 h-10 rounded-full shrink-0 ${iconBg}`}>
                      <MaterialIcon name={notif.icon} filled />
                    </span>
                    <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          {isUnread && (
                            <span
                              className="w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary shrink-0"
                              aria-label="Chưa đọc"
                            />
                          )}
                          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {notif.title}
                          </h2>
                        </div>
                        <span
                          className={`font-label text-label-md tabular-nums whitespace-nowrap shrink-0 ${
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

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNotification(notif.id);
                    }}
                    aria-label={`Xóa thông báo ${notif.title}`}
                    className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high hover:text-light-error dark:hover:text-dark-error transition-colors"
                  >
                    <MaterialIcon name="delete_outline" className="text-body-lg" />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
