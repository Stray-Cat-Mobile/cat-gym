import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ChatMessage,
  DEFAULT_NOTIFICATIONS,
  Exercise,
  EXERCISES,
  GoalOption,
  INITIAL_CHAT_MESSAGES,
  MoodOption,
  MuscleGroupKey,
  TODAY_DATE_KEY,
  TODAY_WORKOUT_TITLE,
} from './data/sakuraData';
import {
  getInitialUserState,
  getTodayWorkoutExercises,
  recordCompletedWorkout,
  SakuraUserState,
  toggleIdInList,
} from './utils/workoutLogic';
import {
  auth,
  loadOrCreateUserProfile,
  recordSessionInFirestore,
  resetUserJourneyInFirestore,
  signInWithGoogle,
  signOutAccount,
  updateUserPreferencesInFirestore,
  updateUserProgressInFirestore,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell, MainTab } from './components/AppShell';
import { OnboardingScreen } from './components/OnboardingScreen';
import { HomeScreen } from './components/HomeScreen';
import { ExerciseLibraryScreen } from './components/ExerciseLibraryScreen';
import { ExerciseDetailScreen } from './components/ExerciseDetailScreen';
import { ActiveWorkoutScreen } from './components/ActiveWorkoutScreen';
import { WorkoutCompleteScreen } from './components/WorkoutCompleteScreen';
import { ProgressCalendarScreen } from './components/ProgressCalendarScreen';
import { ProfileCatScreen } from './components/ProfileCatScreen';
import { NotificationsScreen } from './components/NotificationsScreen';
import { AiCoachScreen } from './components/AiCoachScreen';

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

const STORAGE_KEY = 'sakuragym_user_state_v1';

function readLocalState(): SakuraUserState {
  const defaults = getInitialUserState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SakuraUserState>;
    return {
      ...defaults,
      ...parsed,
      favoriteExerciseIds: Array.isArray(parsed.favoriteExerciseIds)
        ? parsed.favoriteExerciseIds
        : defaults.favoriteExerciseIds,
      completedTodayIds: Array.isArray(parsed.completedTodayIds)
        ? parsed.completedTodayIds
        : defaults.completedTodayIds,
      completedDates: Array.isArray(parsed.completedDates)
        ? parsed.completedDates
        : defaults.completedDates,
      unreadNotificationIds: Array.isArray(parsed.unreadNotificationIds)
        ? parsed.unreadNotificationIds
        : defaults.unreadNotificationIds,
    };
  } catch {
    return defaults;
  }
}

function shouldAutostartFromUrl(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

function SakuraGymApp() {
  const [userState, setUserState] = useState<SakuraUserState>(() => {
    const loaded = readLocalState();
    if (shouldAutostartFromUrl()) {
      return { ...loaded, onboardingCompleted: true };
    }
    return loaded;
  });

  const [route, setRoute] = useState<AppRoute>(() =>
    userState.onboardingCompleted ? 'home' : 'onboarding'
  );
  const [returnRoute, setReturnRoute] = useState<AppRoute>('home');
  const [libraryFilter, setLibraryFilter] = useState<MuscleGroupKey>('all');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('bodyweight-squat');

  const todayExercises = useMemo(() => getTodayWorkoutExercises(EXERCISES), []);
  const [activeQueue, setActiveQueue] = useState<Exercise[]>(todayExercises);
  const [activeStartIndex, setActiveStartIndex] = useState<number>(1);
  const [pendingCompletionSummary, setPendingCompletionSummary] = useState<{
    completedCount: number;
    totalCount: number;
    durationMinutes: number;
  }>({
    completedCount: todayExercises.length,
    totalCount: todayExercises.length,
    durationMinutes: 15,
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [aiAvailable, setAiAvailable] = useState<boolean>(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  // Persist locally on changes
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      // Ignore storage quota issues
    }
  }, [userState]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', userState.themeMode === 'dark');
  }, [userState.themeMode]);

  // Check server-side Gemini availability
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { aiConfigured?: boolean }) => {
        if (active && typeof data.aiConfigured === 'boolean') {
          setAiAvailable(data.aiConfigured);
        }
      })
      .catch(() => {
        // Keep optimistic state; actual request reports clear errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener & cloud profile load
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        try {
          const fallback: SakuraUserState = {
            ...readLocalState(),
            displayName: user.displayName?.split(' ')[0] || 'Linh',
          };
          const cloudState = await loadOrCreateUserProfile(user.uid, fallback);
          setUserState(cloudState);
          if (cloudState.onboardingCompleted) {
            setRoute((prev) => (prev === 'onboarding' ? 'home' : prev));
          }
        } catch (err) {
          console.error('Could not sync cloud profile:', err);
        }
      }
    });
    return unsubscribe;
  }, []);

  const syncPreferences = useCallback(
    (nextState: SakuraUserState) => {
      if (!authUser) return;
      void updateUserPreferencesInFirestore(authUser.uid, nextState).catch((err) => {
        console.error('Failed to sync preferences:', err);
      });
    },
    [authUser]
  );

  const syncProgress = useCallback(
    (nextState: SakuraUserState) => {
      if (!authUser) return;
      void updateUserProgressInFirestore(authUser.uid, nextState).catch((err) => {
        console.error('Failed to sync progress:', err);
      });
    },
    [authUser]
  );

  // Onboarding handlers
  const handleCompleteOnboarding = useCallback(
    (goal: GoalOption, weeklyFrequency: number) => {
      setUserState((prev) => {
        const next: SakuraUserState = {
          ...prev,
          goal,
          weeklyFrequency,
          onboardingCompleted: true,
        };
        syncPreferences(next);
        return next;
      });
      setRoute('home');
    },
    [syncPreferences]
  );

  const handleSkipOnboarding = useCallback(() => {
    setUserState((prev) => {
      const next = { ...prev, onboardingCompleted: true };
      syncPreferences(next);
      return next;
    });
    setRoute('home');
  }, [syncPreferences]);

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

  // Workout flow handlers
  const handleToggleTodayExercise = useCallback(
    (exerciseId: string) => {
      setUserState((prev) => {
        const nextIds = toggleIdInList(prev.completedTodayIds, exerciseId, 20);
        const next = { ...prev, completedTodayIds: nextIds };
        syncProgress(next);
        return next;
      });
    },
    [syncProgress]
  );

  const handleToggleFavorite = useCallback(
    (exerciseId: string) => {
      setUserState((prev) => {
        const nextFavs = toggleIdInList(prev.favoriteExerciseIds, exerciseId, 30);
        const next = { ...prev, favoriteExerciseIds: nextFavs };
        syncProgress(next);
        return next;
      });
    },
    [syncProgress]
  );

  const handleStartTodayWorkout = useCallback(() => {
    const firstIncompleteIdx = todayExercises.findIndex(
      (ex) => !userState.completedTodayIds.includes(ex.id)
    );
    setActiveQueue(todayExercises);
    setActiveStartIndex(firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0);
    setRoute('active-workout');
  }, [todayExercises, userState.completedTodayIds]);

  const handleStartSingleExercise = useCallback((exerciseId: string) => {
    const found = EXERCISES.find((ex) => ex.id === exerciseId);
    if (!found) return;
    setActiveQueue([found]);
    setActiveStartIndex(0);
    setRoute('active-workout');
  }, []);

  const handleFinishActiveWorkout = useCallback(
    (completedIds: string[]) => {
      const isFullWorkout = activeQueue.length > 1;
      setPendingCompletionSummary({
        completedCount: isFullWorkout ? todayExercises.length : completedIds.length,
        totalCount: isFullWorkout ? todayExercises.length : activeQueue.length,
        durationMinutes: isFullWorkout ? userState.sessionMinutes : 5,
      });
      setRoute('workout-complete');
    },
    [activeQueue.length, todayExercises.length, userState.sessionMinutes]
  );

  const handleConfirmWorkoutComplete = useCallback(
    (selectedMood: MoodOption) => {
      const nextState = recordCompletedWorkout(userState, {
        durationMinutes: pendingCompletionSummary.durationMinutes,
        mood: selectedMood,
        dateKey: TODAY_DATE_KEY,
        todayExerciseIds: todayExercises.map((e) => e.id),
      });
      setUserState(nextState);
      syncProgress(nextState);

      if (authUser) {
        void recordSessionInFirestore(authUser.uid, {
          workoutTitle: TODAY_WORKOUT_TITLE,
          durationMinutes: pendingCompletionSummary.durationMinutes,
          completedExercises: pendingCompletionSummary.completedCount,
          totalExercises: pendingCompletionSummary.totalCount,
          mood: selectedMood,
          dateKey: TODAY_DATE_KEY,
        }).catch((err) => {
          console.error('Failed to record workout session:', err);
        });
      }

      setRoute('home');
      showToast('Đã lưu buổi tập hôm nay! Chuỗi ngày của bạn đã tăng lên.');
    },
    [userState, pendingCompletionSummary, todayExercises, syncProgress, authUser, showToast]
  );

  // Profile & preferences handlers
  const handleUpdateDuration = useCallback(
    (minutes: number) => {
      setUserState((prev) => {
        const next = { ...prev, sessionMinutes: minutes };
        syncPreferences(next);
        return next;
      });
    },
    [syncPreferences]
  );

  const handleToggleReminder = useCallback(() => {
    setUserState((prev) => {
      const next = { ...prev, reminderEnabled: !prev.reminderEnabled };
      syncPreferences(next);
      return next;
    });
  }, [syncPreferences]);

  const handleToggleMochiTips = useCallback(() => {
    setUserState((prev) => {
      const next = { ...prev, mochiTipsEnabled: !prev.mochiTipsEnabled };
      syncPreferences(next);
      return next;
    });
  }, [syncPreferences]);

  const handleToggleTheme = useCallback(() => {
    setUserState((prev) => {
      const next: SakuraUserState = {
        ...prev,
        themeMode: prev.themeMode === 'dark' ? 'light' : 'dark',
      };
      syncPreferences(next);
      return next;
    });
  }, [syncPreferences]);

  const handleResetJourney = useCallback(() => {
    const fresh = getInitialUserState();
    setUserState((prev) => ({
      ...fresh,
      displayName: prev.displayName,
      themeMode: prev.themeMode,
      onboardingCompleted: false,
      streakDays: 0,
      totalMinutes: 0,
      totalSessions: 0,
      completedTodayIds: [],
      completedDates: [],
    }));
    if (authUser) {
      void resetUserJourneyInFirestore(authUser.uid).catch((err) => {
        console.error('Failed to reset journey:', err);
      });
    }
    setRoute('onboarding');
  }, [authUser]);

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      showToast('Đã kết nối tài khoản Google và đồng bộ tiến độ!');
    } catch {
      showToast('Chưa thể đăng nhập Google lúc này. Dữ liệu vẫn được lưu trên thiết bị.');
    } finally {
      setAuthBusy(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutAccount();
      showToast('Đã đăng xuất tài khoản Google.');
    } catch {
      showToast('Không thể đăng xuất lúc này.');
    }
  }, [showToast]);

  // Notifications handlers
  const handleMarkAllRead = useCallback(() => {
    setUserState((prev) => {
      const next = { ...prev, unreadNotificationIds: [] };
      syncProgress(next);
      return next;
    });
  }, [syncProgress]);

  const handleMarkOneRead = useCallback(
    (notifId: string) => {
      setUserState((prev) => {
        if (!prev.unreadNotificationIds.includes(notifId)) return prev;
        const next = {
          ...prev,
          unreadNotificationIds: prev.unreadNotificationIds.filter((id) => id !== notifId),
        };
        syncProgress(next);
        return next;
      });
    },
    [syncProgress]
  );

  // AI Coach handlers
  const handleAppendMessages = useCallback((newMessages: ChatMessage[]) => {
    setChatMessages((prev) => [...prev, ...newMessages]);
  }, []);

  const selectedExercise =
    EXERCISES.find((ex) => ex.id === selectedExerciseId) ?? EXERCISES[1];
  const projectedNewStreak = userState.completedDates.includes(TODAY_DATE_KEY)
    ? userState.streakDays
    : userState.streakDays + 1;

  let content: React.ReactNode;

  if (route === 'onboarding') {
    content = (
      <OnboardingScreen
        initialGoal={userState.goal}
        initialFrequency={userState.weeklyFrequency}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />
    );
  } else if (route === 'exercise-detail') {
    content = (
      <ExerciseDetailScreen
        exercise={selectedExercise}
        isFavorite={userState.favoriteExerciseIds.includes(selectedExercise.id)}
        onBack={() => setRoute(returnRoute === 'exercise-detail' ? 'library' : returnRoute)}
        onToggleFavorite={handleToggleFavorite}
        onStartExercise={handleStartSingleExercise}
      />
    );
  } else if (route === 'active-workout') {
    content = (
      <ActiveWorkoutScreen
        exercises={activeQueue}
        initialExerciseIndex={activeStartIndex}
        mochiTipsEnabled={userState.mochiTipsEnabled}
        onExit={() => setRoute('home')}
        onReviewGuide={handleInspectExercise}
        onFinishWorkout={handleFinishActiveWorkout}
      />
    );
  } else if (route === 'workout-complete') {
    content = (
      <WorkoutCompleteScreen
        displayName={userState.displayName}
        durationMinutes={pendingCompletionSummary.durationMinutes}
        completedCount={pendingCompletionSummary.completedCount}
        totalCount={pendingCompletionSummary.totalCount}
        newStreakDays={projectedNewStreak}
        initialMood={userState.lastWorkoutMood}
        onReturnHome={handleConfirmWorkoutComplete}
      />
    );
  } else if (route === 'notifications') {
    content = (
      <NotificationsScreen
        notifications={DEFAULT_NOTIFICATIONS}
        unreadIds={userState.unreadNotificationIds}
        onBack={() => setRoute(returnRoute === 'notifications' ? 'home' : returnRoute)}
        onMarkAllRead={handleMarkAllRead}
        onMarkOneRead={handleMarkOneRead}
      />
    );
  } else if (route === 'ai-coach') {
    content = (
      <AiCoachScreen
        messages={chatMessages}
        userState={userState}
        aiAvailable={aiAvailable}
        onBack={() => setRoute(returnRoute === 'ai-coach' ? 'home' : returnRoute)}
        onOpenSettings={() => setRoute('profile')}
        onAppendMessages={handleAppendMessages}
      />
    );
  } else {
    const activeTab: MainTab =
      route === 'library' || route === 'progress' || route === 'profile' ? route : 'home';

    content = (
      <AppShell
        activeTab={activeTab}
        unreadCount={userState.unreadNotificationIds.length}
        isSynced={Boolean(authUser)}
        onSelectTab={handleSelectTab}
        onOpenNotifications={handleOpenNotifications}
        onOpenAiCoach={handleOpenAiCoach}
      >
        {activeTab === 'home' && (
          <HomeScreen
            userState={userState}
            todayExercises={todayExercises}
            onStartWorkout={handleStartTodayWorkout}
            onToggleExercise={handleToggleTodayExercise}
            onInspectExercise={handleInspectExercise}
          />
        )}
        {activeTab === 'library' && (
          <ExerciseLibraryScreen
            exercises={EXERCISES}
            activeFilter={libraryFilter}
            favoriteIds={userState.favoriteExerciseIds}
            onChangeFilter={setLibraryFilter}
            onSelectExercise={handleInspectExercise}
          />
        )}
        {activeTab === 'progress' && <ProgressCalendarScreen userState={userState} />}
        {activeTab === 'profile' && (
          <ProfileCatScreen
            userState={userState}
            authUser={authUser}
            authBusy={authBusy}
            aiAvailable={aiAvailable}
            onUpdateDuration={handleUpdateDuration}
            onToggleReminder={handleToggleReminder}
            onToggleMochiTips={handleToggleMochiTips}
            onToggleTheme={handleToggleTheme}
            onOpenAiCoach={handleOpenAiCoach}
            onResetJourney={handleResetJourney}
            onSignInGoogle={() => void handleSignInGoogle()}
            onSignOut={() => void handleSignOut()}
          />
        )}
      </AppShell>
    );
  }

  return (
    <>
      {content}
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
