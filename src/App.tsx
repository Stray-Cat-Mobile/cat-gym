import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_NOTIFICATIONS,
  EXERCISES,
  getTodayDateKey,
  getTodayWorkoutPlan,
  INITIAL_CHAT_MESSAGES,
} from './data/sakuraData';
import {
  api,
  getStorageMode,
  type StorageMode,
} from './lib/api';
import type {
  AiMode,
  AppNotification,
  AuthUserSummary,
  BootstrapResponse,
  ChatMessage,
  CreateExercisePayload,
  Exercise,
  GoalOption,
  MoodOption,
  MuscleGroupKey,
  SakuraUserState,
  UpdateProfilePayload,
  WorkoutSession,
} from './types/api';
import {
  computeStreakDays,
  getInitialUserState,
  toggleIdInList,
} from './utils/workoutLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell, MainTab } from './components/AppShell';
import { OnboardingScreen } from './components/OnboardingScreen';
import { HomeScreen } from './components/HomeScreen';
import { ExerciseLibraryScreen } from './components/ExerciseLibraryScreen';
import { WorkoutCompleteScreen } from './components/WorkoutCompleteScreen';
import { ProgressCalendarScreen } from './components/ProgressCalendarScreen';
import { ProfileCatScreen } from './components/ProfileCatScreen';
import { NotificationsScreen } from './components/NotificationsScreen';
import { AiCoachScreen } from './components/AiCoachScreen';

const ExerciseDetailScreen = lazy(() =>
  import('./components/ExerciseDetailScreen').then((m) => ({ default: m.ExerciseDetailScreen }))
);
const ActiveWorkoutScreen = lazy(() =>
  import('./components/ActiveWorkoutScreen').then((m) => ({ default: m.ActiveWorkoutScreen }))
);

type AppRoute =
  | 'onboarding'
  | 'home'
  | 'library'
  | 'progress'
  | 'profile'
  | 'exercise-detail'
  | 'active-workout'
  | 'workout-complete'
  | 'notifications'
  | 'ai-coach';

function shouldAutostartFromUrl(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

function getDeviceSyncLabel(): string {
  try {
    if (
      typeof window !== 'undefined' &&
      (window.location?.protocol === 'sakuragym:' ||
        /iPhone|iPad|iPod/i.test(navigator.userAgent || ''))
    ) {
      return 'Lưu trên iPhone';
    }
  } catch {
    // Ignore navigator/window access issues
  }
  return 'Lưu trên thiết bị';
}

function SakuraGymApp() {
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [storageMode, setStorageMode] = useState<StorageMode>(() => getStorageMode());
  const [todayDateKey, setTodayDateKey] = useState<string>(() => getTodayDateKey());
  const todayDateKeyRef = useRef<string>(todayDateKey);

  const [userState, setUserState] = useState<SakuraUserState>(() => getInitialUserState());
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>(EXERCISES);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>(DEFAULT_NOTIFICATIONS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [aiAvailable, setAiAvailable] = useState<boolean>(true);
  const [aiMode, setAiMode] = useState<AiMode>('local-coach');
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [isSavingSession, setIsSavingSession] = useState<boolean>(false);

  const [route, setRoute] = useState<AppRoute>('onboarding');
  const [returnRoute, setReturnRoute] = useState<AppRoute>('home');
  const [libraryFilter, setLibraryFilter] = useState<MuscleGroupKey>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('bodyweight-squat');

  const todayPlan = useMemo(
    () => getTodayWorkoutPlan(userState.goal, exercises),
    [userState.goal, exercises]
  );
  const todayExercises = todayPlan.exercises;

  const [activeWorkoutTitle, setActiveWorkoutTitle] = useState<string>(todayPlan.title);
  const [activeQueue, setActiveQueue] = useState<Exercise[]>(todayExercises);
  const [activeStartIndex, setActiveStartIndex] = useState<number>(1);
  const [workoutSessionKey, setWorkoutSessionKey] = useState<number>(0);
  const [pendingCompletionSummary, setPendingCompletionSummary] = useState<{
    workoutTitle: string;
    completedExerciseIds: string[];
    completedCount: number;
    totalCount: number;
    durationMinutes: number;
  }>({
    workoutTitle: todayPlan.title,
    completedExerciseIds: todayExercises.map((e) => e.id),
    completedCount: todayExercises.length,
    totalCount: todayExercises.length,
    durationMinutes: 15,
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', userState.themeMode === 'dark');
  }, [userState.themeMode]);

  const applyBootstrap = useCallback((res: BootstrapResponse, localToday: string) => {
    const autostart = shouldAutostartFromUrl();
    const nextUserState = autostart
      ? { ...res.userState, onboardingCompleted: true }
      : res.userState;

    setStorageMode(getStorageMode());
    setAuthUser(res.authUser);
    setUserState(nextUserState);
    setExercises(res.exercises.length > 0 ? res.exercises : EXERCISES);
    setSessions(res.sessions);
    setNotifications(res.notifications);
    setChatMessages(res.chatMessages);
    setAiAvailable(res.aiConfigured);
    setAiMode(res.aiMode);
    const resolvedToday = res.todayDateKey || localToday;
    todayDateKeyRef.current = resolvedToday;
    setTodayDateKey(resolvedToday);
    setRoute(nextUserState.onboardingCompleted ? 'home' : 'onboarding');

    if (autostart && !res.userState.onboardingCompleted) {
      void api.updateProfile({ onboardingCompleted: true }).catch(() => {
        // Ignore non-fatal autostart persistence error
      });
    }
  }, []);

  // Hydrate full app state on mount (server or on-device localBackend)
  useEffect(() => {
    let active = true;
    const localToday = getTodayDateKey();

    api
      .bootstrap(localToday)
      .then((res) => {
        if (!active) return;
        applyBootstrap(res, localToday);
      })
      .catch((err) => {
        if (!active) return;
        showToast(err instanceof Error ? err.message : 'Không thể khởi tạo dữ liệu ứng dụng.');
      })
      .finally(() => {
        if (active) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      active = false;
    };
  }, [applyBootstrap, showToast]);

  // Refresh todayDateKey, daily completions, and streak if app stays open or suspended across midnight
  useEffect(() => {
    let active = true;

    const syncTodayDate = () => {
      const latest = getTodayDateKey();
      if (latest === todayDateKeyRef.current) return;

      todayDateKeyRef.current = latest;
      setTodayDateKey(latest);
      setUserState((prev) => ({
        ...prev,
        completedTodayIds: [],
        streakDays: computeStreakDays(prev.completedDates, latest),
      }));

      void api
        .bootstrap(latest, { allowDeviceFallback: getStorageMode() === 'device' })
        .then((res) => {
          if (!active || todayDateKeyRef.current !== latest) return;
          const syncedToday = res.todayDateKey || latest;
          todayDateKeyRef.current = syncedToday;
          setTodayDateKey(syncedToday);
          setStorageMode(getStorageMode());
          setAuthUser(res.authUser);
          setUserState(res.userState);
          setExercises(res.exercises.length > 0 ? res.exercises : EXERCISES);
          setSessions(res.sessions);
          setNotifications(res.notifications);
          setChatMessages(res.chatMessages);
          setAiAvailable(res.aiConfigured);
          setAiMode(res.aiMode);
        })
        .catch(() => {
          // Ignore transient network errors; optimistic midnight reset above remains in place
        });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncTodayDate();
      }
    };
    window.addEventListener('focus', syncTodayDate);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      window.removeEventListener('focus', syncTodayDate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Onboarding handlers
  const handleCompleteOnboarding = useCallback(
    (displayName: string, goal: GoalOption, weeklyFrequency: number) => {
      const cleanName = displayName.trim() || 'Linh';
      setUserState((prev) => ({
        ...prev,
        displayName: cleanName,
        goal,
        weeklyFrequency,
        onboardingCompleted: true,
      }));
      setRoute('home');

      void api
        .updateProfile({
          displayName: cleanName,
          goal,
          weeklyFrequency,
          onboardingCompleted: true,
        })
        .then((res) => {
          setAuthUser(res.authUser);
          setUserState(res.userState);
          setNotifications(res.notifications);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Không thể lưu thiết lập ban đầu.');
        });
    },
    [showToast]
  );

  const handleSkipOnboarding = useCallback(() => {
    setUserState((prev) => ({
      ...prev,
      onboardingCompleted: true,
    }));
    setRoute('home');

    void api
      .updateProfile({ onboardingCompleted: true })
      .then((res) => {
        setAuthUser(res.authUser);
        setUserState(res.userState);
        setNotifications(res.notifications);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Không thể đồng bộ trạng thái.');
      });
  }, [showToast]);

  // Navigation helpers
  const handleSelectTab = useCallback((tab: MainTab) => {
    setRoute(tab);
  }, []);

  const handleOpenNotifications = useCallback(() => {
    setReturnRoute(route);
    setRoute('notifications');
  }, [route]);

  const handleOpenAiCoach = useCallback(() => {
    setReturnRoute(route);
    setRoute('ai-coach');
  }, [route]);

  const handleInspectExercise = useCallback(
    (exerciseId: string) => {
      setSelectedExerciseId(exerciseId);
      setReturnRoute(route);
      setRoute('exercise-detail');
    },
    [route]
  );

  // Exercise & favorite handlers
  const handleToggleTodayExercise = useCallback(
    (exerciseId: string) => {
      let wasDone = false;
      setUserState((prev) => {
        wasDone = prev.completedTodayIds.includes(exerciseId);
        return {
          ...prev,
          completedTodayIds: toggleIdInList(prev.completedTodayIds, exerciseId, 20),
        };
      });

      void api
        .toggleTodayExercise(exerciseId, todayDateKey)
        .then((res) => {
          setUserState((prev) => ({
            ...prev,
            completedTodayIds: res.completedTodayIds,
          }));
        })
        .catch((err) => {
          setUserState((prev) => ({
            ...prev,
            completedTodayIds: wasDone
              ? prev.completedTodayIds.includes(exerciseId)
                ? prev.completedTodayIds
                : [...prev.completedTodayIds, exerciseId].slice(0, 20)
              : prev.completedTodayIds.filter((id) => id !== exerciseId),
          }));
          showToast(err instanceof Error ? err.message : 'Không thể cập nhật bài tập hôm nay.');
        });
    },
    [todayDateKey, showToast]
  );

  const handleToggleFavorite = useCallback(
    (exerciseId: string) => {
      let wasFav = false;
      setUserState((prev) => {
        wasFav = prev.favoriteExerciseIds.includes(exerciseId);
        return {
          ...prev,
          favoriteExerciseIds: toggleIdInList(prev.favoriteExerciseIds, exerciseId, 30),
        };
      });

      void api
        .toggleFavorite(exerciseId)
        .then((res) => {
          setUserState((prev) => ({
            ...prev,
            favoriteExerciseIds: res.favoriteExerciseIds,
          }));
        })
        .catch((err) => {
          setUserState((prev) => ({
            ...prev,
            favoriteExerciseIds: wasFav
              ? prev.favoriteExerciseIds.includes(exerciseId)
                ? prev.favoriteExerciseIds
                : [...prev.favoriteExerciseIds, exerciseId].slice(0, 30)
              : prev.favoriteExerciseIds.filter((id) => id !== exerciseId),
          }));
          showToast(err instanceof Error ? err.message : 'Không thể cập nhật mục yêu thích.');
        });
    },
    [showToast]
  );

  const handleCreateExercise = useCallback(
    async (payload: CreateExercisePayload) => {
      const res = await api.createExercise(payload);
      setExercises((prev) => [...prev, res.exercise]);
      showToast(`Đã thêm bài tập "${res.exercise.name}"!`);
    },
    [showToast]
  );

  const handleDeleteExercise = useCallback(
    async (exerciseId: string) => {
      try {
        await api.deleteExercise(exerciseId);
        setExercises((prev) => prev.filter((ex) => ex.id !== exerciseId));
        setUserState((prev) => ({
          ...prev,
          favoriteExerciseIds: prev.favoriteExerciseIds.filter((id) => id !== exerciseId),
          completedTodayIds: prev.completedTodayIds.filter((id) => id !== exerciseId),
        }));
        setRoute('library');
        showToast('Đã xóa bài tập tự tạo.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không thể xóa bài tập.');
      }
    },
    [showToast]
  );

  // Active workout handlers
  const handleStartTodayWorkout = useCallback(() => {
    const firstIncompleteIdx = todayExercises.findIndex(
      (ex) => !userState.completedTodayIds.includes(ex.id)
    );
    setActiveWorkoutTitle(todayPlan.title);
    setActiveQueue(todayExercises);
    setActiveStartIndex(firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0);
    setWorkoutSessionKey((k) => k + 1);
    setRoute('active-workout');
  }, [todayExercises, todayPlan.title, userState.completedTodayIds]);

  const handleStartSingleExercise = useCallback(
    (exerciseId: string) => {
      const found = exercises.find((ex) => ex.id === exerciseId);
      if (!found) return;
      setActiveWorkoutTitle(found.name);
      setActiveQueue([found]);
      setActiveStartIndex(0);
      setWorkoutSessionKey((k) => k + 1);
      setRoute('active-workout');
    },
    [exercises]
  );

  const handleFinishActiveWorkout = useCallback(
    (result: { completedExerciseIds: string[]; elapsedMinutes: number; workoutTitle: string }) => {
      const isFullWorkout = activeQueue.length > 1;
      const fallbackDuration = isFullWorkout ? userState.sessionMinutes : 5;
      setPendingCompletionSummary({
        workoutTitle: result.workoutTitle || activeWorkoutTitle || todayPlan.title,
        completedExerciseIds: result.completedExerciseIds,
        completedCount: result.completedExerciseIds.length,
        totalCount: activeQueue.length,
        durationMinutes: Math.max(1, result.elapsedMinutes || fallbackDuration),
      });
      setRoute('workout-complete');
    },
    [activeQueue.length, activeWorkoutTitle, todayPlan.title, userState.sessionMinutes]
  );

  const handleConfirmWorkoutComplete = useCallback(
    (selectedMood: MoodOption) => {
      if (isSavingSession) return;

      setIsSavingSession(true);
      void api
        .createSession({
          workoutTitle: pendingCompletionSummary.workoutTitle,
          durationMinutes: pendingCompletionSummary.durationMinutes,
          completedExercises: pendingCompletionSummary.completedCount,
          totalExercises: pendingCompletionSummary.totalCount,
          exerciseIds: pendingCompletionSummary.completedExerciseIds,
          mood: selectedMood,
          dateKey: todayDateKey,
        })
        .then((res) => {
          setSessions((prev) => [res.session, ...prev]);
          setUserState(res.userState);
          setNotifications(res.notifications);
          setRoute('home');
          showToast('Đã lưu buổi tập hôm nay! Chuỗi ngày của bạn đã được cập nhật.');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Không thể lưu buổi tập.');
        })
        .finally(() => {
          setIsSavingSession(false);
        });
    },
    [isSavingSession, pendingCompletionSummary, showToast, todayDateKey]
  );

  const handleDeleteSession = useCallback(
    async (sessionId: string) => {
      try {
        const res = await api.deleteSession(sessionId);
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        setUserState(res.userState);
        showToast('Đã xóa buổi tập khỏi lịch sử.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không thể xóa buổi tập.');
      }
    },
    [showToast]
  );

  // Profile, preferences & auth handlers
  const handleUpdateProfile = useCallback(
    (patch: UpdateProfilePayload) => {
      let prevPatch: UpdateProfilePayload = {};
      let prevAuthDisplayName: string | undefined;

      setUserState((prev) => {
        const rollback: UpdateProfilePayload = {};
        for (const key of Object.keys(patch) as Array<keyof UpdateProfilePayload>) {
          (rollback as Record<string, unknown>)[key] = prev[key];
        }
        prevPatch = rollback;
        return {
          ...prev,
          ...patch,
        };
      });
      if (patch.displayName) {
        const nextName = patch.displayName;
        setAuthUser((prev) => {
          prevAuthDisplayName = prev?.displayName;
          return prev ? { ...prev, displayName: nextName } : prev;
        });
      }

      void api
        .updateProfile(patch)
        .then((res) => {
          setAuthUser(res.authUser);
          setUserState(res.userState);
          setNotifications(res.notifications);
        })
        .catch((err) => {
          setUserState((prev) => ({
            ...prev,
            ...prevPatch,
          }));
          if (prevAuthDisplayName !== undefined) {
            const oldName = prevAuthDisplayName;
            setAuthUser((prev) => (prev ? { ...prev, displayName: oldName } : prev));
          }
          showToast(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ.');
        });
    },
    [showToast]
  );

  const handleResetJourney = useCallback(() => {
    void api
      .resetJourney()
      .then((res) => {
        setUserState(res.userState);
        setSessions(res.sessions);
        setNotifications(res.notifications);
        setRoute('onboarding');
        showToast('Đã đặt lại hành trình tập luyện.');
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Không thể đặt lại hành trình.');
      });
  }, [showToast]);

  const handleRegister = useCallback(
    async (email: string, password: string, displayName?: string): Promise<string | null> => {
      setAuthBusy(true);
      try {
        const res = await api.register(email, password, displayName);
        setAuthUser(res.authUser);
        setUserState(res.userState);
        setExercises(res.exercises.length > 0 ? res.exercises : EXERCISES);
        setSessions(res.sessions);
        setNotifications(res.notifications);
        setChatMessages(res.chatMessages);
        showToast('Đăng ký tài khoản thành công!');
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Đăng ký tài khoản thất bại.';
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const handleLogin = useCallback(
    async (email: string, password: string): Promise<string | null> => {
      setAuthBusy(true);
      try {
        const res = await api.login(email, password);
        setAuthUser(res.authUser);
        setUserState(res.userState);
        setExercises(res.exercises.length > 0 ? res.exercises : EXERCISES);
        setSessions(res.sessions);
        setNotifications(res.notifications);
        setChatMessages(res.chatMessages);
        setRoute(res.userState.onboardingCompleted ? 'home' : 'onboarding');
        showToast('Đăng nhập thành công!');
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Đăng nhập thất bại.';
      } finally {
        setAuthBusy(false);
      }
    },
    [showToast]
  );

  const handleLogout = useCallback(async (): Promise<void> => {
    setAuthBusy(true);
    try {
      await api.logout();
      const boot = await api.bootstrap(todayDateKey);
      applyBootstrap(boot, todayDateKey);
      showToast('Đã đăng xuất tài khoản.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể đăng xuất lúc này.');
    } finally {
      setAuthBusy(false);
    }
  }, [applyBootstrap, showToast, todayDateKey]);

  // Notifications handlers
  const handleMarkAllRead = useCallback(() => {
    let prevNotifications: AppNotification[] = [];
    let prevUnreadIds: string[] = [];
    setNotifications((prev) => {
      prevNotifications = prev;
      return prev.map((item) => ({ ...item, isRead: true }));
    });
    setUserState((prev) => {
      prevUnreadIds = prev.unreadNotificationIds;
      return { ...prev, unreadNotificationIds: [] };
    });

    void api
      .markAllNotificationsRead()
      .then((res) => {
        setUserState((prev) => ({
          ...prev,
          unreadNotificationIds: res.unreadNotificationIds,
        }));
      })
      .catch((err) => {
        setNotifications(prevNotifications);
        setUserState((prev) => ({ ...prev, unreadNotificationIds: prevUnreadIds }));
        showToast(err instanceof Error ? err.message : 'Không thể cập nhật thông báo.');
      });
  }, [showToast]);

  const handleMarkOneRead = useCallback(
    (notifId: string) => {
      let prevNotifications: AppNotification[] = [];
      let prevUnreadIds: string[] = [];
      setNotifications((prev) => {
        prevNotifications = prev;
        return prev.map((item) => (item.id === notifId ? { ...item, isRead: true } : item));
      });
      setUserState((prev) => {
        prevUnreadIds = prev.unreadNotificationIds;
        return {
          ...prev,
          unreadNotificationIds: prev.unreadNotificationIds.filter((id) => id !== notifId),
        };
      });

      void api
        .markNotificationRead(notifId)
        .then((res) => {
          setNotifications((prev) =>
            prev.map((item) => (item.id === notifId ? res.notification : item))
          );
          setUserState((prev) => ({
            ...prev,
            unreadNotificationIds: res.unreadNotificationIds,
          }));
        })
        .catch((err) => {
          setNotifications(prevNotifications);
          setUserState((prev) => ({ ...prev, unreadNotificationIds: prevUnreadIds }));
          showToast(err instanceof Error ? err.message : 'Không thể đánh dấu đã đọc.');
        });
    },
    [showToast]
  );

  const handleDeleteNotification = useCallback(
    (notifId: string) => {
      let prevNotifications: AppNotification[] = [];
      let prevUnreadIds: string[] = [];
      setNotifications((prev) => {
        prevNotifications = prev;
        return prev.filter((item) => item.id !== notifId);
      });
      setUserState((prev) => {
        prevUnreadIds = prev.unreadNotificationIds;
        return {
          ...prev,
          unreadNotificationIds: prev.unreadNotificationIds.filter((id) => id !== notifId),
        };
      });

      void api
        .deleteNotification(notifId)
        .then((res) => {
          setUserState((prev) => ({
            ...prev,
            unreadNotificationIds: res.unreadNotificationIds,
          }));
        })
        .catch((err) => {
          setNotifications(prevNotifications);
          setUserState((prev) => ({ ...prev, unreadNotificationIds: prevUnreadIds }));
          showToast(err instanceof Error ? err.message : 'Không thể xóa thông báo.');
        });
    },
    [showToast]
  );

  // AI Coach handlers
  const handleSendMessage = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const tempUserId = `temp-user-${Date.now()}`;
    const optimisticUserMsg: ChatMessage = {
      id: tempUserId,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await api.sendChatMessage(trimmed);
      setAiMode(res.aiMode);
      setChatMessages((prev) => [
        ...prev.filter((msg) => msg.id !== tempUserId),
        res.userMessage,
        res.mochiMessage,
      ]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: `err-mochi-${Date.now()}`,
        role: 'mochi',
        text: err instanceof Error ? err.message : 'Mochi đang bận một chút, bạn thử lại nhé!',
        isError: true,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, errorMsg]);
    }
  }, []);

  const handleClearChat = useCallback(async () => {
    try {
      const res = await api.clearChatMessages();
      setChatMessages(res.messages);
      showToast('Đã làm mới cuộc trò chuyện với Mochi.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xóa lịch sử trò chuyện.');
    }
  }, [showToast]);

  if (isBootstrapping) {
    return (
      <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col items-center justify-center px-page-margin gap-gutter-md">
        <div className="w-16 h-16 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high flex items-center justify-center animate-pulse">
          <span className="material-symbols-outlined text-light-primary dark:text-dark-primary text-3xl">
            pets
          </span>
        </div>
        <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
          Đang đánh thức mèo Mochi...
        </p>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Đang chuẩn bị lộ trình tập luyện của bạn
        </p>
      </div>
    );
  }

  const selectedExercise =
    exercises.find((ex) => ex.id === selectedExerciseId) ?? exercises[1] ?? exercises[0];

  const projectedNewStreak = userState.completedDates.includes(todayDateKey)
    ? Math.max(1, userState.streakDays)
    : computeStreakDays([...userState.completedDates, todayDateKey], todayDateKey);

  const syncLabel =
    storageMode === 'device'
      ? getDeviceSyncLabel()
      : authUser && !authUser.isGuest
        ? 'Đã đồng bộ tài khoản'
        : 'Đã đồng bộ máy chủ';

  const keepActiveWorkoutMounted =
    route === 'active-workout' ||
    (route === 'exercise-detail' && returnRoute === 'active-workout');

  let content: React.ReactNode = null;

  if (route === 'onboarding') {
    content = (
      <OnboardingScreen
        initialName={userState.displayName}
        initialGoal={userState.goal}
        initialFrequency={userState.weeklyFrequency}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  } else if (route === 'exercise-detail') {
    content = (
      <Suspense fallback={null}>
        <ExerciseDetailScreen
          exercise={selectedExercise}
          isFavorite={userState.favoriteExerciseIds.includes(selectedExercise.id)}
          onBack={() => setRoute(returnRoute === 'exercise-detail' ? 'library' : returnRoute)}
          onToggleFavorite={handleToggleFavorite}
          onStartExercise={handleStartSingleExercise}
          onDeleteExercise={selectedExercise.isCustom ? handleDeleteExercise : undefined}
        />
      </Suspense>
    );
  } else if (route === 'active-workout') {
    content = null;
  } else if (route === 'workout-complete') {
    content = (
      <WorkoutCompleteScreen
        displayName={userState.displayName}
        workoutTitle={pendingCompletionSummary.workoutTitle}
        durationMinutes={pendingCompletionSummary.durationMinutes}
        completedCount={pendingCompletionSummary.completedCount}
        totalCount={pendingCompletionSummary.totalCount}
        newStreakDays={projectedNewStreak}
        initialMood={userState.lastWorkoutMood}
        isSaving={isSavingSession}
        onReturnHome={handleConfirmWorkoutComplete}
      />
    );
  } else if (route === 'notifications') {
    content = (
      <NotificationsScreen
        notifications={notifications}
        unreadIds={userState.unreadNotificationIds}
        onBack={() => setRoute(returnRoute === 'notifications' ? 'home' : returnRoute)}
        onMarkAllRead={handleMarkAllRead}
        onMarkOneRead={handleMarkOneRead}
        onDeleteNotification={handleDeleteNotification}
      />
    );
  } else if (route === 'ai-coach') {
    content = (
      <AiCoachScreen
        messages={chatMessages}
        userState={userState}
        aiAvailable={aiAvailable}
        aiMode={aiMode}
        onBack={() => setRoute(returnRoute === 'ai-coach' ? 'home' : returnRoute)}
        onOpenSettings={() => setRoute('profile')}
        onSendMessage={handleSendMessage}
        onClearChat={handleClearChat}
      />
    );
  } else {
    const activeTab: MainTab =
      route === 'library' || route === 'progress' || route === 'profile' ? route : 'home';

    content = (
      <AppShell
        activeTab={activeTab}
        unreadCount={userState.unreadNotificationIds.length}
        showFloatingAi={activeTab !== 'profile'}
        syncLabel={syncLabel}
        onSelectTab={handleSelectTab}
        onOpenNotifications={handleOpenNotifications}
        onOpenAiCoach={handleOpenAiCoach}
      >
        {activeTab === 'home' && (
          <HomeScreen
            userState={userState}
            todayDateKey={todayDateKey}
            todayWorkoutTitle={todayPlan.title}
            todayWorkoutSubtitle={todayPlan.subtitle}
            todayExercises={todayExercises}
            onStartWorkout={handleStartTodayWorkout}
            onToggleExercise={handleToggleTodayExercise}
            onInspectExercise={handleInspectExercise}
          />
        )}
        {activeTab === 'library' && (
          <ExerciseLibraryScreen
            exercises={exercises}
            activeFilter={libraryFilter}
            favoriteIds={userState.favoriteExerciseIds}
            onChangeFilter={setLibraryFilter}
            onSelectExercise={handleInspectExercise}
            onCreateExercise={handleCreateExercise}
          />
        )}
        {activeTab === 'progress' && (
          <ProgressCalendarScreen
            userState={userState}
            todayDateKey={todayDateKey}
            sessions={sessions}
            onDeleteSession={handleDeleteSession}
          />
        )}
        {activeTab === 'profile' && (
          <ProfileCatScreen
            userState={userState}
            authUser={authUser}
            authBusy={authBusy}
            aiAvailable={aiAvailable}
            aiMode={aiMode}
            storageMode={storageMode}
            onUpdateProfile={handleUpdateProfile}
            onOpenAiCoach={handleOpenAiCoach}
            onResetJourney={handleResetJourney}
            onRegister={handleRegister}
            onLogin={handleLogin}
            onLogout={handleLogout}
          />
        )}
      </AppShell>
    );
  }

  return (
    <>
      {content}
      {keepActiveWorkoutMounted && (
        <div className={route === 'active-workout' ? undefined : 'hidden'}>
          <Suspense fallback={null}>
            <ActiveWorkoutScreen
              key={workoutSessionKey}
              workoutTitle={activeWorkoutTitle}
              exercises={activeQueue}
              initialExerciseIndex={activeStartIndex}
              mochiTipsEnabled={userState.mochiTipsEnabled}
              onExit={() => setRoute('home')}
              onReviewGuide={handleInspectExercise}
              onFinishWorkout={handleFinishActiveWorkout}
            />
          </Suspense>
        </div>
      )}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 lg:top-6 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[calc(100%-2rem)] rounded-full bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-5 py-3 shadow-lg text-center font-label text-label-md"
        >
          {toastMessage}
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SakuraGymApp />
    </ErrorBoundary>
  );
}
