import React, { useEffect, useState } from 'react';
import {
  FREQUENCY_OPTIONS,
  GOAL_OPTIONS,
  SAKURA_IMAGES,
  SESSION_DURATION_OPTIONS,
} from '../data/sakuraData';
import type {
  AiMode,
  AuthUserSummary,
  SakuraUserState,
  UpdateProfilePayload,
} from '../types/api';
import { MaterialIcon, ResilientImage } from './SakuraMedia';

interface ProfileCatScreenProps {
  userState: SakuraUserState;
  authUser: AuthUserSummary | null;
  authBusy: boolean;
  aiAvailable: boolean;
  aiMode: AiMode;
  storageMode?: 'server' | 'device';
  serverUrl?: string;
  onChangeServerUrl?: (url: string) => Promise<string | null>;
  onUpdateProfile: (patch: UpdateProfilePayload) => void;
  onOpenAiCoach: () => void;
  onResetJourney: () => void;
  onRegister: (email: string, password: string, displayName?: string) => Promise<string | null>;
  onLogin: (email: string, password: string) => Promise<string | null>;
  onLogout: () => Promise<void>;
}

export function ProfileCatScreen({
  userState,
  authUser,
  authBusy,
  aiAvailable,
  aiMode,
  storageMode = 'device',
  serverUrl = '',
  onChangeServerUrl,
  onUpdateProfile,
  onOpenAiCoach,
  onResetJourney,
  onRegister,
  onLogin,
  onLogout,
}: ProfileCatScreenProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerName, setRegisterName] = useState(userState.displayName);
  const [authError, setAuthError] = useState<string | null>(null);

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrlDraft, setServerUrlDraft] = useState(serverUrl);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverBusy, setServerBusy] = useState(false);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userState.displayName);
  const [showDurationPicker, setShowDurationPicker] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setNameDraft(userState.displayName);
  }, [userState.displayName]);

  useEffect(() => {
    setServerUrlDraft(serverUrl);
  }, [serverUrl]);

  const isSignedInAccount = Boolean(authUser && !authUser.isGuest);
  const isServerMode = storageMode === 'server';

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (authBusy) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Mật khẩu cần có ít nhất 6 ký tự.');
      return;
    }

    setAuthError(null);
    const errMsg =
      authTab === 'register'
        ? await onRegister(trimmedEmail, password, registerName.trim() || undefined)
        : await onLogin(trimmedEmail, password);

    if (errMsg) {
      setAuthError(errMsg);
    } else {
      setPassword('');
    }
  }

  function handleSaveDisplayName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    onUpdateProfile({ displayName: trimmed });
    setEditingName(false);
  }

  async function handleSaveServerUrl(nextUrl: string) {
    if (!onChangeServerUrl || serverBusy) return;
    const trimmed = nextUrl.trim();
    if (trimmed && !/^https?:\/\/.+/i.test(trimmed)) {
      setServerError('Địa chỉ máy chủ cần bắt đầu bằng http:// hoặc https://');
      return;
    }

    setServerError(null);
    setServerBusy(true);
    try {
      const err = await onChangeServerUrl(trimmed);
      if (err) {
        setServerError(err);
      } else {
        setShowServerConfig(false);
      }
    } finally {
      setServerBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-section">
      {/* Profile Identity Block */}
      <section aria-label="Thông tin hồ sơ và mèo đồng hành">
        <article className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-lg">
              <ResilientImage
                src={SAKURA_IMAGES.mochiCoach}
                alt={`Ảnh đại diện mèo Mochi và ${userState.displayName}`}
                className="w-20 h-20 object-cover rounded-full border-2 border-light-primary dark:border-dark-primary shrink-0"
                fallbackLabel="Mochi"
              />
              <div className="flex flex-col gap-gutter-xs">
                {editingName ? (
                  <form onSubmit={handleSaveDisplayName} className="flex flex-wrap items-center gap-2">
                    <label htmlFor="profile-display-name" className="sr-only">
                      Tên hiển thị
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={nameDraft}
                      maxLength={80}
                      onChange={(e) => setNameDraft(e.target.value)}
                      className="min-h-[38px] rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary dark:border-dark-primary px-3 py-1 font-headline text-title-md text-light-on-surface dark:text-dark-on-surface focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="min-h-[36px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-3 py-1 font-label text-label-md"
                    >
                      Lưu
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(userState.displayName);
                        setEditingName(false);
                      }}
                      className="min-h-[36px] rounded-full border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1 font-label text-label-md"
                    >
                      Hủy
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      {userState.displayName} &amp; Mèo Mochi
                    </h1>
                    <button
                      type="button"
                      onClick={() => setEditingName(true)}
                      aria-label="Sửa tên hiển thị"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-sakura-mist dark:hover:bg-dark-surface-container-high text-light-primary dark:text-dark-primary transition-colors"
                    >
                      <MaterialIcon name="edit" className="text-body-md" />
                    </button>
                  </div>
                )}

                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {userState.goal} • {userState.totalSessions} buổi đã tập
                </p>
                <div className="pt-gutter-xs flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-gutter-md py-gutter-xs font-label text-label-md tabular-nums">
                    Mục tiêu: {userState.weeklyFrequency} buổi / tuần
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-1 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap ${
                  isServerMode
                    ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                }`}
              >
                <MaterialIcon name={isServerMode ? 'cloud_done' : 'smartphone'} className="text-body-md" />
                {isServerMode ? 'Đã đồng bộ máy chủ' : 'Lưu trực tiếp trên iPhone'}
              </span>
              {isSignedInAccount && authUser?.email && (
                <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {authUser.email}
                </span>
              )}
            </div>
          </div>
        </article>
      </section>

      {/* SakuraGym Account & Sync Card */}
      <section aria-label="Tài khoản SakuraGym">
        <article className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-gutter-sm">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                <MaterialIcon name="person" filled />
              </span>
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Tài khoản SakuraGym
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isSignedInAccount
                    ? isServerMode
                      ? 'Dữ liệu tập luyện của bạn đang được đồng bộ an toàn với máy chủ.'
                      : 'Tài khoản và lịch sử tập của bạn đang được lưu trực tiếp trên iPhone.'
                    : isServerMode
                      ? 'Đăng ký để lưu tiến độ lâu dài trên máy chủ — toàn bộ lịch sử tập hiện tại sẽ được giữ nguyên tự động!'
                      : 'Dữ liệu đang lưu trực tiếp trên iPhone. Đăng ký tài khoản để bảo vệ hồ sơ riêng — toàn bộ tiến độ hiện tại được giữ nguyên tự động!'}
                </p>
              </div>
            </div>
          </div>

          {isSignedInAccount && authUser ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  {authUser.email}
                </span>
                <span className="font-body text-label-sm text-light-tertiary dark:text-dark-tertiary">
                  {isServerMode ? 'Đã đồng bộ máy chủ' : 'Lưu trực tiếp trên iPhone'}
                </span>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onLogout()}
                className="min-h-[42px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-xs font-label text-label-md hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <MaterialIcon name="logout" className="text-body-md" />
                <span>{authBusy ? 'Đang xử lý...' : 'Đăng xuất tài khoản'}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              <div className="inline-flex self-start rounded-full bg-light-surface-container-low dark:bg-dark-surface-container p-1 border border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                  }}
                  className={`min-h-[36px] rounded-full px-4 py-1 font-label text-label-md transition-colors ${
                    authTab === 'register'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Đăng ký
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`min-h-[36px] rounded-full px-4 py-1 font-label text-label-md transition-colors ${
                    authTab === 'login'
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Đăng nhập
                </button>
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  {authError}
                </p>
              )}

              <form onSubmit={(e) => void handleAuthSubmit(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="auth-email" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="linh@example.com"
                    disabled={authBusy}
                    className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="auth-password" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Mật khẩu
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ít nhất 6 ký tự"
                    disabled={authBusy}
                    className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                  />
                </div>

                {authTab === 'register' && (
                  <div className="sm:col-span-2 flex flex-col gap-gutter-xs">
                    <label htmlFor="auth-display-name" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Tên hiển thị (tùy chọn)
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      placeholder="Linh"
                      maxLength={80}
                      disabled={authBusy}
                      className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-xl py-gutter-sm font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95 disabled:opacity-60"
                  >
                    <MaterialIcon name={authTab === 'register' ? 'person_add' : 'login'} className="text-body-md" />
                    <span>
                      {authBusy
                        ? 'Đang xử lý...'
                        : authTab === 'register'
                          ? 'Đăng ký & Lưu tiến độ'
                          : 'Đăng nhập'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Optional Custom Server Connection Row */}
          {onChangeServerUrl && (
            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <button
                type="button"
                aria-expanded={showServerConfig}
                onClick={() => {
                  setServerError(null);
                  setShowServerConfig((prev) => !prev);
                }}
                className="w-full flex items-center justify-between gap-gutter-md text-left py-1"
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <MaterialIcon name="dns" className="text-light-primary dark:text-dark-primary shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Kết nối máy chủ riêng (Tùy chọn)
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {serverUrl ? serverUrl : 'Đang lưu trực tiếp trên thiết bị'}
                    </span>
                  </div>
                </div>
                <MaterialIcon
                  name={showServerConfig ? 'expand_less' : 'chevron_right'}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                />
              </button>

              {showServerConfig && (
                <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-sm">
                  <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nhập địa chỉ máy chủ SakuraGym (ví dụ: https://... hoặc http://192.168.1.10:3000) để đồng bộ SQLite từ xa, hoặc để trống để chạy độc lập trên iPhone.
                  </p>

                  {serverError && (
                    <p
                      role="alert"
                      className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-xs font-body text-body-md"
                    >
                      {serverError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-gutter-sm">
                    <label htmlFor="custom-server-url" className="sr-only">
                      Địa chỉ máy chủ SakuraGym
                    </label>
                    <input
                      id="custom-server-url"
                      type="url"
                      value={serverUrlDraft}
                      onChange={(e) => setServerUrlDraft(e.target.value)}
                      placeholder="http://192.168.1.10:3000"
                      disabled={serverBusy}
                      className="flex-1 min-h-[42px] rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={serverBusy}
                        onClick={() => void handleSaveServerUrl(serverUrlDraft)}
                        className="min-h-[42px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-lg py-gutter-xs font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-60 whitespace-nowrap"
                      >
                        {serverBusy ? 'Đang kết nối...' : 'Lưu máy chủ'}
                      </button>
                      {(serverUrl || serverUrlDraft) && (
                        <button
                          type="button"
                          disabled={serverBusy}
                          onClick={() => {
                            setServerUrlDraft('');
                            void handleSaveServerUrl('');
                          }}
                          className="min-h-[42px] rounded-full border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-low disabled:opacity-60 whitespace-nowrap"
                        >
                          Dùng trên iPhone
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-start">
        {/* Training Preferences */}
        <section className="lg:col-span-6 flex flex-col gap-gutter-md" aria-label="Nhịp độ và nhắc lịch">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Mục tiêu &amp; Nhịp độ
          </h2>

          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {/* Goal Chips */}
            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Mục tiêu luyện tập
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn mục tiêu luyện tập">
                {GOAL_OPTIONS.map((goal) => {
                  const active = userState.goal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateProfile({ goal })}
                      className={`min-h-[38px] rounded-full px-3.5 py-1.5 border font-label text-label-md transition-colors ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weekly Frequency Chips */}
            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Số buổi mỗi tuần
              </span>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn số buổi mỗi tuần">
                {FREQUENCY_OPTIONS.map((opt) => {
                  const active = userState.weeklyFrequency === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateProfile({ weeklyFrequency: opt.value })}
                      className={`min-h-[38px] rounded-full px-4 py-1.5 border font-label text-label-md tabular-nums transition-colors ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {opt.title} ({opt.subtitle})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Session Duration */}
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
                        onClick={() => onUpdateProfile({ sessionMinutes: mins })}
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

            {/* Reminder Toggle + Time Input */}
            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary shrink-0">
                    <MaterialIcon name="alarm" />
                  </span>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Nhắc lịch tập
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {userState.reminderTime} hằng ngày
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={userState.reminderEnabled}
                  aria-label="Bật nhắc lịch tập"
                  onClick={() => onUpdateProfile({ reminderEnabled: !userState.reminderEnabled })}
                  className={`w-12 h-7 rounded-full p-1 flex items-center transition-colors duration-state-change shrink-0 ${
                    userState.reminderEnabled
                      ? 'bg-light-primary dark:bg-dark-primary justify-end'
                      : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-light-on-primary dark:bg-dark-on-primary shadow-sm" />
                </button>
              </div>

              {userState.reminderEnabled && (
                <div className="flex items-center justify-between gap-gutter-md pl-12">
                  <label
                    htmlFor="profile-reminder-time"
                    className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Giờ nhắc hằng ngày
                  </label>
                  <input
                    id="profile-reminder-time"
                    type="time"
                    value={userState.reminderTime}
                    onChange={(e) => {
                      if (e.target.value) {
                        onUpdateProfile({ reminderTime: e.target.value });
                      }
                    }}
                    className="min-h-[38px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-3 py-1 font-mono text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Mochi Tips Toggle */}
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
                onClick={() => onUpdateProfile({ mochiTipsEnabled: !userState.mochiTipsEnabled })}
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
          {/* AI Assistant Card */}
          <section className="flex flex-col gap-gutter-md" aria-label="Trợ lý AI Mèo Mochi">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Trợ lý AI Mèo Mochi
              </h2>
              <span
                className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap ${
                  aiAvailable || aiMode === 'gemini'
                    ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                }`}
              >
                {aiMode === 'gemini' ? 'Gemini AI • Đã kết nối' : 'Mochi Coach • Trên thiết bị'}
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

          {/* Appearance & Journey */}
          <section className="flex flex-col gap-gutter-md" aria-label="Giao diện và lộ trình">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Giao diện &amp; Lộ trình
            </h2>

            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              <button
                type="button"
                onClick={() =>
                  onUpdateProfile({
                    themeMode: userState.themeMode === 'dark' ? 'light' : 'dark',
                  })
                }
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
        </div>
      </div>
    </div>
  );
}
