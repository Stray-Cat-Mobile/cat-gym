import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  getInitialUserState,
  SakuraUserState,
  validateUserProfilePayload,
  validateWorkoutSessionPayload,
} from '../utils/workoutLogic';
import { MoodOption, TODAY_DATE_KEY } from '../data/sakuraData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateUserProfile(
  uid: string,
  fallbackState: SakuraUserState
): Promise<SakuraUserState> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName: typeof data.displayName === 'string' ? data.displayName : fallbackState.displayName,
        goal: data.goal ?? fallbackState.goal,
        weeklyFrequency: typeof data.weeklyFrequency === 'number' ? data.weeklyFrequency : fallbackState.weeklyFrequency,
        sessionMinutes: typeof data.sessionMinutes === 'number' ? data.sessionMinutes : fallbackState.sessionMinutes,
        reminderEnabled: typeof data.reminderEnabled === 'boolean' ? data.reminderEnabled : fallbackState.reminderEnabled,
        reminderTime: typeof data.reminderTime === 'string' ? data.reminderTime : fallbackState.reminderTime,
        mochiTipsEnabled: typeof data.mochiTipsEnabled === 'boolean' ? data.mochiTipsEnabled : fallbackState.mochiTipsEnabled,
        themeMode: data.themeMode === 'dark' ? 'dark' : 'light',
        onboardingCompleted:
          typeof data.onboardingCompleted === 'boolean'
            ? data.onboardingCompleted
            : fallbackState.onboardingCompleted,
        streakDays: typeof data.streakDays === 'number' ? data.streakDays : fallbackState.streakDays,
        totalMinutes: typeof data.totalMinutes === 'number' ? data.totalMinutes : fallbackState.totalMinutes,
        totalSessions: typeof data.totalSessions === 'number' ? data.totalSessions : fallbackState.totalSessions,
        favoriteExerciseIds: Array.isArray(data.favoriteExerciseIds) ? data.favoriteExerciseIds : [],
        completedTodayIds: Array.isArray(data.completedTodayIds) ? data.completedTodayIds : [],
        completedDates: Array.isArray(data.completedDates) ? data.completedDates : [],
        unreadNotificationIds: Array.isArray(data.unreadNotificationIds) ? data.unreadNotificationIds : [],
        lastWorkoutMood: fallbackState.lastWorkoutMood,
      };
    }

    const initialPayload = {
      uid,
      displayName: (fallbackState.displayName || 'Linh').slice(0, 80),
      goal: fallbackState.goal,
      weeklyFrequency: fallbackState.weeklyFrequency,
      sessionMinutes: fallbackState.sessionMinutes,
      reminderEnabled: fallbackState.reminderEnabled,
      reminderTime: fallbackState.reminderTime,
      mochiTipsEnabled: fallbackState.mochiTipsEnabled,
      themeMode: fallbackState.themeMode,
      onboardingCompleted: fallbackState.onboardingCompleted,
      streakDays: fallbackState.streakDays,
      totalMinutes: fallbackState.totalMinutes,
      totalSessions: fallbackState.totalSessions,
      favoriteExerciseIds: fallbackState.favoriteExerciseIds.slice(0, 30),
      completedTodayIds: fallbackState.completedTodayIds.slice(0, 20),
      completedDates: fallbackState.completedDates.slice(0, 60),
      unreadNotificationIds: fallbackState.unreadNotificationIds.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const validation = validateUserProfilePayload(initialPayload, uid);
    if (!validation.valid) {
      throw new Error(`Invalid profile payload: ${validation.reason}`);
    }

    await setDoc(userRef, initialPayload);
    return fallbackState;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserPreferencesInFirestore(
  uid: string,
  state: SakuraUserState
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: (state.displayName || 'Linh').slice(0, 80),
      goal: state.goal,
      weeklyFrequency: state.weeklyFrequency,
      sessionMinutes: state.sessionMinutes,
      reminderEnabled: state.reminderEnabled,
      reminderTime: state.reminderTime,
      mochiTipsEnabled: state.mochiTipsEnabled,
      themeMode: state.themeMode,
      onboardingCompleted: state.onboardingCompleted,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserProgressInFirestore(
  uid: string,
  state: SakuraUserState
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      streakDays: state.streakDays,
      totalMinutes: state.totalMinutes,
      totalSessions: state.totalSessions,
      favoriteExerciseIds: state.favoriteExerciseIds.slice(0, 30),
      completedTodayIds: state.completedTodayIds.slice(0, 20),
      completedDates: state.completedDates.slice(0, 60),
      unreadNotificationIds: state.unreadNotificationIds.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetUserJourneyInFirestore(uid: string): Promise<void> {
  const path = `users/${uid}`;
  const defaults = getInitialUserState();
  try {
    await updateDoc(doc(db, 'users', uid), {
      goal: defaults.goal,
      weeklyFrequency: defaults.weeklyFrequency,
      onboardingCompleted: false,
      streakDays: 0,
      totalMinutes: 0,
      totalSessions: 0,
      completedTodayIds: [],
      completedDates: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface StoredWorkoutSession {
  id: string;
  workoutTitle: string;
  durationMinutes: number;
  completedExercises: number;
  totalExercises: number;
  mood: MoodOption;
  dateKey: string;
}

export async function recordSessionInFirestore(
  uid: string,
  session: Omit<StoredWorkoutSession, 'id'>
): Promise<void> {
  const sessionId = `sess_${Date.now()}`;
  const path = `users/${uid}/sessions/${sessionId}`;
  const payload = {
    ownerId: uid,
    workoutTitle: session.workoutTitle.slice(0, 100),
    durationMinutes: Math.max(1, Math.min(180, Math.round(session.durationMinutes))),
    completedExercises: session.completedExercises,
    totalExercises: session.totalExercises,
    mood: session.mood,
    dateKey: session.dateKey || TODAY_DATE_KEY,
    createdAt: serverTimestamp(),
  };

  const validation = validateWorkoutSessionPayload(payload, uid, sessionId);
  if (!validation.valid) {
    throw new Error(`Invalid session payload: ${validation.reason}`);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'sessions', sessionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listRecentSessions(uid: string): Promise<StoredWorkoutSession[]> {
  const path = `users/${uid}/sessions`;
  try {
    const q = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workoutTitle: String(data.workoutTitle ?? ''),
        durationMinutes: Number(data.durationMinutes ?? 15),
        completedExercises: Number(data.completedExercises ?? 4),
        totalExercises: Number(data.totalExercises ?? 4),
        mood: (data.mood as MoodOption) ?? 'Vừa sức',
        dateKey: String(data.dateKey ?? TODAY_DATE_KEY),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
